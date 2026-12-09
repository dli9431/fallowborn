'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'data/events_church_rulers.js', 'js/government_church_ai.js', 'js/government_church_lands.js',
  'js/government_church_peace.js', 'js/government_church_factions.js', 'js/government_powers.js',
  'js/government_ecclesiastical.js', 'js/ecclesiastical_strategies.js', 'js/events.js', 'js/schema.js', 'js/climate.js',
  'js/treasury.js', 'js/institutions.js', 'data/government_powers_church.js', 'data/starts_church_rulers.js',
  'data/bookmark_church_rulers.js', 'data/bookmark_1204.js', 'data/bookmark_1241.js'
]);
const { test, expect } = require('../support/fixture');
const { startParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const ROME = { bookmark:'1204', code:'ECCLESIA-1204-farmer-roma-m-Leo' };
const ABBESS = { bookmark:'1241', scenario:'judenta_zurich_1241', declaredOpening:true, revision:'church_rulers_v1' };
const RULER = ['protector_stays', 'fugitive_altar', 'relics', 'chapter_split', 'town_charter', 'hard_winter', 'peace_oath']
  .map(function (id) { return 'church_rulers_' + id; });
const SUBJECT = ['protector_men', 'altar_refuge', 'pilgrims_pass', 'canons_vote', 'charter_meeting', 'church_grain', 'new_tenant']
  .map(function (id) { return 'church_rulers_' + id; });

/* Page helpers, as the early king events use them:
     CR.ready(id)   whether an event can come now
     CR.draw(id)    puts one event on a story day with nothing else to choose
     CR.words(item) every word of it as the player reads it
     CR.choose(id, index)   the receipt of a choice, with what it said before */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.treasuryInitialize(FB.state);
    const s = FB.state, CR = window.CR = {};
    CR.now = function () { return Math.floor(s.turn / 90); };
    CR.next = function () { s.turn = (CR.now() + 1) * 90; };
    CR.stamp = function () { return JSON.stringify([s, FB.getRngState(), FB.getUidCounter()]); };
    CR.ready = function (id) {
      const ev = FB.eventById(id);
      return FB.eventPeriodEnabled(s, ev) && FB.checkTrigger(s, ev.trigger, {});
    };
    CR.draw = function (id) {
      const fired = {}, waits = {};
      FBDATA.events.forEach(function (ev) { if (ev.id !== id) { fired[ev.id] = true; waits[ev.id] = s.turn; } });
      const kept = [s.player.fired, s.player.cooldowns, s.slotDays, FBDATA.events.map(function (ev) { return ev.cooldown; })];
      s.player.fired = fired;
      s.player.cooldowns = waits;
      s.slotDays = [s.date.day];
      s.eventQueue = [];
      FBDATA.events.forEach(function (ev) { if (ev.id !== id) ev.cooldown = 1; });
      const found = FB.pickDailyEvents(s).filter(function (item) { return item.id === id; })[0] || null;
      FBDATA.events.forEach(function (ev, i) { if (kept[3][i] === undefined) delete ev.cooldown; else ev.cooldown = kept[3][i]; });
      s.player.fired = kept[0];
      s.player.cooldowns = kept[1];
      s.slotDays = kept[2];
      return found;
    };
    CR.words = function (item) {
      const ev = FB.eventById(item.id), paths = ['title', 'text'];
      ev.options.forEach(function (option, i) {
        paths.push('options.' + i + '.label', 'options.' + i + '.desc');
        if (option.success) paths.push('options.' + i + '.success.text', 'options.' + i + '.failure.text');
      });
      return paths.map(function (path) { return FB.eventText(s, s.player.charId, ev, path, item.ctx); }).join('\n');
    };
    // What the choice's own records say before and after.
    function said(records, mode) {
      return records.filter(function (x) { return x.type === 'churchRule'; }).map(function (x) { return FB.eventImpactText(s, x, mode); });
    }
    CR.choose = function (id, index) {
      const ev = FB.eventById(id), option = ev.options[index], preview = FB.previewEventOption(s, ev, option, {});
      const receipt = FB.resolveEventOption(s, ev, option, {}, {});
      if (!receipt) throw new Error('Not resolved: ' + id + ' ' + index);
      return { before:said(preview.compact, 'preview'), after:said(receipt.impacts, 'resolved') };
    };
    // Every event of the pack is offered, and each of them reads well.
    CR.drawAll = function (ids, faults) {
      return ids.filter(function (id) {
        const item = CR.draw(id);
        if (!item) { faults.push(id + ' did not come'); return false; }
        const words = CR.words(item);
        if (/[{}]|undefined|—/.test(words)) faults.push(id + ' ' + words);
        return true;
      });
    };
  });
}

test('the pack holds these fourteen events, each custom effect explains itself, and the pack opens in 1070',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const pack = FBDATA.events.filter(function (ev) { return ev.pack === 'church_rulers'; });
      const customs = {};
      pack.forEach(function (ev) {
        ev.options.forEach(function (o) {
          [o.effects, o.success && o.success.effects, o.failure && o.failure.effects].forEach(function (fx) {
            if (fx && fx.custom) customs[fx.custom] = true;
          });
        });
      });
      return { ids:pack.map(function (ev) { return ev.id; }), period:FBDATA.eventPacks.church_rulers,
        customs:Object.keys(customs).sort(),
        adapters:Object.keys(customs).every(function (id) {
          const a = FB.eventImpactAdapters[id];
          return typeof FB.fns[id] === 'function' && !!a && typeof a.preview === 'function' && typeof a.report === 'function';
        }) };
    });
    expect(r.ids).toEqual(RULER.concat(SUBJECT));
    expect(r.period).toEqual({ eras:['high_medieval'], yearMin:1070 });
    expect(r.customs).toEqual(['church_chapter_pleased', 'church_chapter_slighted', 'church_nobles_pleased',
      'church_nobles_slighted', 'church_protector_leaves', 'church_town_pleased', 'church_town_presses', 'church_town_slighted']);
    expect(r.adapters).toBe(true);
  });

test('every ruler event comes to an abbess who rules, and its choices move the protector, the groups and the town but no public money',
  async function ({ page }, info) {
    await startParityGame(page, info, ABBESS);
    await addHelpers(page);
    const r = await page.evaluate(function (lists) {
      const s = FB.state, L = FB.churchLands, C = FB.churchPeace, F = FB.churchFactions, E = FB.ecclesiasticalGovernment;
      const rid = FB.realmIdForRulerCharacter(s, s.player.charId), capital = s.realms[rid].capital, out = { faults:[] };
      s.turn = CR.now() * 90;
      s.realms[rid].treasury.gold = 1000;
      s.player.gold = 500;
      s.player.prestige = 100;
      s.eventQueue = [];
      const before = CR.stamp();
      out.open = lists.ruler.filter(CR.ready);
      out.pure = before === CR.stamp();

      // A protector who keeps the see's dues, a holy peace and a winter.
      if (!s.churchLands) s.churchLands = {};
      const rec = s.churchLands[rid] || (s.churchLands[rid] = { paid:CR.now(), counties:{} });
      const lay = L.lords(s, rid)[0] || Object.keys(s.realms).filter(function (id) {
        return id !== rid && id !== 'player' && s.realms[id].alive && !E.active(s, id);
      })[0];
      if (!rec.protector) rec.protector = { lord:lay, men:50, share:10, since:s.turn };
      rec.protector.held = { county:capital, since:s.turn };
      const peace = C.quote(s, rid, 'peace_proclaim', {});
      if (!peace || !peace.ok || !C.act(s, peace)) throw new Error('No peace: ' + JSON.stringify(peace));
      s.date.season = 3;
      out.all = lists.ruler.filter(CR.ready);
      out.subjects = lists.subject.filter(CR.ready);
      out.drawn = CR.drawAll(lists.ruler, out.faults);

      // The choices. Public money stays where it is; only the household pays.
      const pub = FB.treasuryAvailable(s, rid), purse = s.player.gold, prestige = s.player.prestige;
      out.kneel = CR.choose('church_rulers_protector_stays', 1);
      out.freed = [L.status(s, rid).seized, s.player.prestige - prestige, !!s.churchLands[rid].protector];
      out.charter = CR.choose('church_rulers_town_charter', 0);
      out.asked = [F.view(s, rid).groups.filter(function (g) { return g.id === 'town'; })[0].ask, F.charterOpen(s, rid),
        CR.ready('church_rulers_town_charter')];
      out.barns = CR.choose('church_rulers_hard_winter', 0);
      out.grain = CR.choose('church_rulers_hard_winter', 1);
      out.oath = CR.choose('church_rulers_peace_oath', 2);
      out.altar = CR.choose('church_rulers_fugitive_altar', 0);
      out.relics = CR.choose('church_rulers_relics', 2);
      out.chapter = CR.choose('church_rulers_chapter_split', 0);
      out.moods = ['chapter', 'town', 'nobles'].map(function (g) { return F.mood(s, rid, g); });
      out.money = [Math.abs(FB.treasuryAvailable(s, rid) - pub) < 0.01, s.player.gold - purse];
      out.later = [CR.ready('church_rulers_protector_stays'), CR.ready('church_rulers_peace_oath')];
      return out;
    }, { ruler:RULER, subject:SUBJECT });
    // Without a seized county, a winter or a peace, four come at once.
    expect(r.open).toEqual(['church_rulers_fugitive_altar', 'church_rulers_relics', 'church_rulers_chapter_split', 'church_rulers_town_charter']);
    expect(r.pure).toBe(true);
    expect(r.all).toEqual(RULER);
    expect(r.subjects).toEqual([]);
    expect(r.faults).toEqual([]);
    expect(r.drawn).toEqual(RULER);
    expect(r.kneel.before[0]).toContain('The protector gives back');
    expect(r.kneel.after[0]).toContain('The protector gives back');
    expect(r.freed).toEqual([null, -6, true]);
    expect(r.charter).toEqual({ before:['The townspeople press for a charter'], after:['The townspeople press for a charter'] });
    expect(r.asked).toEqual(['charter', false, false]);
    expect(r.barns).toEqual({ before:['The convent thinks less of you (-15)'], after:['The convent thinks less of you (-15)'] });
    expect(r.grain).toEqual({ before:[], after:[] });
    expect(r.oath).toEqual({ before:['The local families may think better of you'], after:['The local families think better of you (+12)'] });
    expect(r.altar.after).toEqual(['The local families think less of you (-15)']);
    expect(r.relics.after).toEqual(['The convent thinks less of you (-15)']);
    expect(r.chapter.after).toEqual(['The convent thinks better of you (+12)']);
    expect(r.moods).toEqual([52, 70, 67]);
    expect(r.money).toEqual([true, -30]);
    expect(r.later).toEqual([false, true]);
  });

test('every event for those under a religious ruler comes to a farmer under the pope, and the pope answers the town they joined',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function (lists) {
      const s = FB.state, A = FB.churchAI, L = FB.churchLands, F = FB.churchFactions, rid = 'papacy_1204', out = { faults:[] };
      s.turn = CR.now() * 90;
      s.realms[rid].treasury.gold = 1000;
      L.lords(s, rid).forEach(function (id) { s.realms[id].treasury.gold = 1000; });
      s.player.gold = 200;
      s.eventQueue = [];
      out.open = lists.subject.filter(CR.ready);

      // The pope takes a protector of his own accord and leases the farmer's county.
      FBDATA.governmentPowers.religious_choices.numbers.chances = { protector:100, lease:0 };
      FB.governmentPowers.invalidate();
      const made = A.season(s, rid);
      const lease = L.quote(s, rid, 'land_lease', { provinceId:'roma', tenantId:L.tenants(s, rid)[0] });
      out.staged = [made && made.id, !!lease && lease.ok && L.act(s, lease)];
      s.date.season = 3;
      out.all = lists.subject.filter(CR.ready);
      out.rulers = lists.ruler.filter(CR.ready);
      out.drawn = CR.drawAll(lists.subject, out.faults);

      // Household money pays for everything the farmer gives.
      const pub = FB.treasuryAvailable(s, rid), purse = s.player.gold;
      out.oath = CR.choose('church_rulers_charter_meeting', 0);
      out.asked = [F.view(s, rid).groups.filter(function (g) { return g.id === 'town'; })[0].ask, CR.ready('church_rulers_charter_meeting')];
      CR.choose('church_rulers_new_tenant', 0);
      CR.choose('church_rulers_protector_men', 0);
      CR.choose('church_rulers_pilgrims_pass', 0);
      CR.choose('church_rulers_church_grain', 1);
      out.money = [Math.abs(FB.treasuryAvailable(s, rid) - pub) < 0.01, s.player.gold - purse];

      // At the next season the pope answers the town at one sitting.
      CR.next();
      out.answer = [F.courtDay(s, rid), A.decided(s, rid), F.view(s, rid).groups.filter(function (g) { return g.id === 'town'; })[0].ask];
      return out;
    }, { ruler:RULER, subject:SUBJECT });
    expect(r.open).toEqual(['church_rulers_altar_refuge', 'church_rulers_pilgrims_pass', 'church_rulers_canons_vote', 'church_rulers_charter_meeting']);
    expect(r.staged).toEqual(['protector', true]);
    expect(r.all).toEqual(SUBJECT);
    expect(r.rulers).toEqual([]);
    expect(r.faults).toEqual([]);
    expect(r.drawn).toEqual(SUBJECT);
    expect(r.oath).toEqual({ before:['The townspeople press for a charter'], after:['The townspeople press for a charter'] });
    expect(r.asked).toEqual(['charter', false]);
    expect(r.money).toEqual([true, -18]);
    expect(r.answer).toEqual([1, 'answer', null]);
  });
