'use strict';
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html', 'css/style.css', 'js/government_church_ai.js', 'js/government_church_lands.js', 'js/government_church_peace.js',
  'js/government_church_factions.js', 'js/government_powers.js', 'js/government_ecclesiastical.js',
  'js/ecclesiastical_strategies.js', 'js/authority.js', 'js/treasury.js', 'js/institutions.js', 'js/events.js', 'js/schema.js',
  'js/mods.js', 'js/ui_ecclesiastical.js', 'js/ui_misc.js', 'js/ui_modals.js', 'data/government_powers.js',
  'data/government_powers_church.js', 'data/events_church_rulers.js', 'data/actions.js', 'data/ecclesiastical_profiles.js',
  'data/bookmark_1204.js'
]);
const { test, expect } = require('../support/fixture');
const { openGameWithMods } = require('../support/game/stored-mod');
const { startPreparedParityGame } = require('../support/game/parity');
const { startHistoricalGame } = require('../support/game/historical-start');
const { engineSources } = require('../support/source-literals');
const { quotedCounts } = require('../support/content-id-reviews');

// Every case boots its own page.
test.describe.configure({ mode:'parallel' });

const ROME = { bookmark:'1204', code:'ECCLESIA-1204-farmer-roma-m-Leo' };
const HILL = { bookmark:'hill_lands_world', code:'HILL-hill_lands_world-hill_sister-hill_cloister-f-Reader' };

/* The hill world of the church factions example, with a row of its own for the
   shrine keeper's choices and an event that reads religious rule. */
function hillMod() {
  const mod = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../fixtures/authoring/church-factions-hill.json'), 'utf8'));
  mod.name = 'Hill choices example';
  mod.governmentPowers.hill_rite_choices = { power:'church_choices', faiths:['hill_rite'], priority:5,
    numbers:{ keep:0, guardSeasons:1, leaseMost:60, chances:{ protector:0, lease:100 } } };
  mod.events = [{ id:'hill_town_oath', pack:'church_rulers', title:'The Town Swears an Oath', weight:5, cooldown:10,
    trigger:{ minAge:16, state:[{ reader:'church_rule', args:{ holder:true, power:'church_factions', charter:true } }] },
    text:'The people of the cloister town have sworn to stand together until they have a charter.',
    options:[
      { label:'Hear them at the next sitting.', desc:'They ask in form.', effects:{ custom:'church_town_presses' } },
      { label:'Send them home.', desc:'They go, for now.', effects:{ prestige:-2 } }
    ] }];
  return JSON.stringify(mod);
}

/* Page helpers: the bundled rows changed where a case needs them, the start of
   the next season without the days between, a chapter that has agreed, and a
   stamp that shows nothing was changed or drawn. */
async function addHelpers(page) {
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.auto.all = true; FB.game.auto.style = 'first';
    FB.treasuryInitialize(FB.state);
    window.AI = {
      set:function (patch) {
        Object.assign(FBDATA.governmentPowers.religious_choices.numbers, patch);
        FB.governmentPowers.invalidate();
      },
      peace:function (chance) {
        FBDATA.governmentPowers.religious_peace.numbers.aiChance = chance;
        FB.governmentPowers.invalidate();
      },
      now:function () { return Math.floor(FB.state.turn / 90); },
      next:function () { FB.state.turn = (AI.now() + 1) * 90; },
      // Public money that leaves exactly this much to spend.
      spare:function (rid, amount) {
        const s = FB.state, n = FB.churchAI.terms(s, rid);
        s.realms[rid].treasury.gold += FB.ecclesiasticalGovernment.profile(s, rid).reserve + n.keep + amount - FB.treasuryAvailable(s, rid);
      },
      assent:function (chapterId, rid) {
        const s = FB.state, row = s.localInstitutions[chapterId], key = 'realm:' + rid;
        row.standing = row.standing || {};
        row.standing[key] = 100;
        if (row.petitions && row.petitions[key]) row.petitions[key].retryTurn = 0;
        const realm = { kind:'realm', id:rid }, terms = { protection:true, courts:true, tolerance:true };
        if (!FB.localInstitutionSettle(s, chapterId, realm, terms))
          throw new Error('The chapter did not agree: ' + ['petition', 'bargain', 'ratify'].map(function (step) {
            return FB.localInstitutionQuote(s, chapterId, realm, step, terms).reason;
          }).join(' / '));
      },
      stamp:function () { return JSON.stringify([FB.state, FB.getRngState(), FB.getUidCounter()]); }
    };
  });
}

test('a pope nobody plays takes the weakest protector one season and leases a county the next, from public money, one choice a season',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, A = FB.churchAI, L = FB.churchLands, C = FB.churchPeace, rid = 'papacy_1204', out = {};
      s.turn = AI.now() * 90;
      s.realms[rid].treasury.gold = 1000;
      L.lords(s, rid).forEach(function (id) { s.realms[id].treasury.gold = 1000; });
      AI.set({ chances:{ protector:100, lease:0 } });
      AI.peace(100);
      const n = A.terms(s, rid), household = s.player.gold, before = AI.stamp();
      out.reads = [A.terms(s, 'player'), A.decided(s, rid), A.purse(s, rid, n) > 0, A.choices, FB.churchFactions.waiting(s, rid)];
      const open = L.lords(s, rid).map(function (lord) { return L.quote(s, rid, 'guard_hire', { lord:lord, share:false }); })
        .filter(function (q) { return !!q && q.ok && q.cost * n.guardSeasons <= A.purse(s, rid, n); })
        .sort(function (a, b) { return a.men - b.men || (a.terms.lord < b.terms.lord ? -1 : 1); });
      out.pure = before === AI.stamp();
      const gold = FB.treasuryAvailable(s, rid), rng = FB.getRngState();
      const made = A.season(s, rid), p = s.churchLands[rid].protector;
      out.hired = [made.id, made.done.deed, made.done.terms.lord === open[0].terms.lord, made.done.terms.share, p.lord === open[0].terms.lord];
      out.paid = [made.done.cost > 0, Math.abs(gold - FB.treasuryAvailable(s, rid) - made.done.cost) < 0.01, p.pay === made.done.cost];
      out.rng = rng === FB.getRngState();
      out.saved = JSON.stringify(s.realms[rid].churchChoice) === JSON.stringify({ season:AI.now(), id:'protector' });
      // Nothing else this season, not even a peace the pope could pay for.
      out.again = [A.season(s, rid), C.aiProclaim(s, rid, FB.governmentPowers.get(s, rid, 'church_peace').numbers),
        !!C.guarding(s, 'roma')];

      // Next season the pope leases an outlying county to the richest neighbor.
      AI.next();
      AI.set({ chances:{ protector:0, lease:100 } });
      const tenant = L.tenants(s, rid)[0], theirs = FB.treasuryAvailable(s, tenant), mine = FB.treasuryAvailable(s, rid);
      const lease = A.season(s, rid), row = s.churchLands[rid].counties[lease.done.provinceId];
      out.lease = [lease.id, lease.done.deed, lease.done.provinceId !== s.realms[rid].capital, row.tenant === tenant,
        lease.done.rent >= lease.done.receipts, L.status(s, rid).leased.length];
      out.fine = [Math.abs(FB.treasuryAvailable(s, rid) - mine - lease.done.fine) < 0.01,
        Math.abs(theirs - FB.treasuryAvailable(s, tenant) - lease.done.fine) < 0.01];
      out.household = s.player.gold - household;
      out.season = s.realms[rid].churchChoice.season === AI.now();
      return out;
    });
    expect(r.reads).toEqual([null, null, true, ['protector', 'lease'], false]);
    expect(r.pure).toBe(true);
    expect(r.hired).toEqual(['protector', 'guard_hire', true, false, true]);
    expect(r.paid).toEqual([true, true, true]);
    expect(r.rng).toBe(true);
    expect(r.saved).toBe(true);
    expect(r.again).toEqual([null, false, false]);
    expect(r.lease).toEqual(['lease', 'land_lease', true, true, true, 1]);
    expect(r.fine).toEqual([true, true]);
    expect(r.household).toBe(0);
    expect(r.season).toBe(true);

    // Someone who lives under the pope sees what was decided this season.
    await page.evaluate(function () { FB.ui.showEcclesiasticalGovernment('papacy_1204'); });
    await expect(page.locator('[data-ecclesiastical-list]')).toContainText('This season');
    await expect(page.locator('[data-ecclesiastical-list]')).toContainText('Leased a county');
    await expect(page.locator('#ecclesiastical-lands')).toContainText('Counties leased: 1 of');
  });

test('a pope answers the demands that waited before any peace, proclaims it the next season, and the season makes one choice',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, A = FB.churchAI, F = FB.churchFactions, C = FB.churchPeace, rid = 'papacy_1204', out = {};
      s.turn = AI.now() * 90;
      s.realms[rid].treasury.gold = 1000;
      AI.set({ chances:{ protector:0, lease:0 } });
      AI.peace(100);
      const peace = FB.governmentPowers.get(s, rid, 'church_peace').numbers;
      // The town asked a season ago.
      s.churchFactions = s.churchFactions || {};
      s.churchFactions[rid] = { paid:AI.now(), groups:{ town:{ mood:60, ask:'dues', since:s.turn - 90 } } };
      out.first = [F.waiting(s, rid), C.aiProclaim(s, rid, peace), A.decided(s, rid)];
      out.answered = [F.courtDay(s, rid), A.decided(s, rid), F.view(s, rid).groups.filter(function (g) { return g.id === 'town'; })[0].ask,
        F.waiting(s, rid), C.aiProclaim(s, rid, peace)];
      AI.next();
      out.peace = [C.aiProclaim(s, rid, peace), A.decided(s, rid), !!C.guarding(s, 'roma'), F.courtDay(s, rid)];

      // A whole season: everything settles first, then the pope makes one choice.
      AI.next();
      AI.peace(0);
      AI.set({ chances:{ protector:100, lease:0 } });
      const had = !!(s.churchLands && s.churchLands[rid] && s.churchLands[rid].protector);
      FB.authoritySeason(s);
      out.hook = [had, s.realms[rid].churchChoice.season === AI.now(), s.realms[rid].churchChoice.id,
        !!s.churchLands[rid].protector, A.season(s, rid)];
      return out;
    });
    expect(r.first).toEqual([true, false, null]);
    expect(r.answered).toEqual([1, 'answer', null, false, false]);
    expect(r.peace).toEqual([true, 'peace', true, 0]);
    expect(r.hook).toEqual([false, true, 'protector', true, null]);
  });

test('a pope with nothing to spare promises a share or goes without, and goes to law against a protector who holds a county',
  async function ({ page }, info) {
    await startHistoricalGame(page, info, ROME);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, A = FB.churchAI, L = FB.churchLands, rid = 'papacy_1204', out = {};
      s.turn = AI.now() * 90;
      L.lords(s, rid).forEach(function (id) { s.realms[id].treasury.gold = 1000; });
      AI.set({ chances:{ protector:100, lease:0 } });
      AI.spare(rid, 0);
      const shares = L.lords(s, rid).map(function (lord) { return L.quote(s, rid, 'guard_hire', { lord:lord, share:true }); })
        .filter(function (q) { return !!q && q.ok; });
      const gold = FB.treasuryAvailable(s, rid), made = A.season(s, rid);
      out.poor = { purse:A.purse(s, rid, A.terms(s, rid)), share:made ? made.done.terms.share : null, shares:shares.length > 0,
        spent:Math.round((gold - FB.treasuryAvailable(s, rid)) * 100) / 100 };

      // Another season: the protector has taken a county's dues.
      AI.next();
      s.realms[rid].treasury.gold = 1000;
      const lord = L.lords(s, rid)[0];
      s.churchLands = s.churchLands || {};
      s.churchLands[rid] = { paid:AI.now(), counties:{}, protector:{ lord:lord, men:50, pay:2, since:s.turn - 360,
        held:{ county:'spoleto', since:s.turn - 90 } } };
      const ways = ['guard_appeal', 'guard_court'].filter(function (deed) { const q = L.quote(s, rid, deed, {}); return !!q && q.ok; });
      const rng = FB.getRngState(), law = A.season(s, rid), p = s.churchLands[rid].protector;
      out.law = { deed:law && law.done.deed, first:ways[0] || null, rng:rng === FB.getRngState(),
        done:!!law && (law.done.deed === 'guard_appeal' ? !p.held : p.tried === s.turn), id:law && law.id };
      return out;
    });
    expect(r.poor.purse).toBe(0);
    expect(r.poor.share).toBe(r.poor.shares ? true : null);
    expect(r.poor.spent).toBe(0);
    expect(r.law.first).not.toBeNull();
    expect(r.law).toEqual({ deed:r.law.first, first:r.law.first, rng:true, done:true, id:'protector' });
  });

/* The ids of every FBDATA table, collected as content-id-ratchet.spec.js does. */
function collectDataIds() {
  function plain(value) { return !!value && Object.prototype.toString.call(value) === '[object Object]'; }
  const out = {};
  function walk(name, value, depth) {
    if (Array.isArray(value)) {
      out[name] = value.filter(function (row) { return plain(row) && typeof row.id === 'string'; })
        .map(function (row) { return row.id; });
      return;
    }
    if (!plain(value)) return;
    const keys = Object.keys(value);
    if (!keys.length) return;
    if (keys.every(function (key) { return plain(value[key]); })) { out[name] = keys; return; }
    if (depth >= 2) return;
    keys.forEach(function (key) { walk(name + '.' + key, value[key], depth + 1); });
  }
  Object.keys(FBDATA).forEach(function (key) { walk(key, FBDATA[key], 0); });
  return out;
}

test('a JSON mod gives the shrine keeper its own choices and the abbess an event of its own, and the abbess’s sheet works on a phone',
  async function ({ page }, info) {
    const text = hillMod();
    await openGameWithMods(page, info, [text]);
    const refused = await page.evaluate(function (text) {
      const before = JSON.stringify([FBDATA.governmentPowers, FBDATA.events.length, FB.getRngState(), FB.getUidCounter()]);
      function faults(change) {
        const mod = JSON.parse(text);
        // The mod is already applied, so a candidate adds a row and an event of its own.
        mod.governmentPowers.hill_choices_again = mod.governmentPowers.hill_rite_choices;
        delete mod.governmentPowers.hill_rite_choices;
        mod.events[0].id = 'hill_town_oath_again';
        change(mod.governmentPowers.hill_choices_again.numbers, mod.events[0].trigger.state[0].args);
        return FB.mods.validate(mod).length > 0;
      }
      const refused = [
        function (n) { n.keep = -1; },
        function (n) { n.guardSeasons = 41; },
        function (n) { n.leaseMost = 101; },
        function (n) { delete n.chances.lease; },
        function (n) { n.chances.peace = 5; },
        function (n) { n.chances.protector = '20'; },
        function (n) { delete n.keep; },
        function (n, a) { delete a.holder; },
        function (n, a) { a.holder = 'yes'; },
        function (n, a) { a.power = 'tithes'; },
        function (n, a) { a.seized = 1; },
        function (n, a) { a.parish = true; }
      ].map(faults);
      return { good:faults(function () {}), refused:refused,
        same:before === JSON.stringify([FBDATA.governmentPowers, FBDATA.events.length, FB.getRngState(), FB.getUidCounter()]) };
    }, text);
    expect(refused).toEqual({ good:false, refused:Array(12).fill(true), same:true });

    // The new engine file quotes no content id.
    const tables = await page.evaluate(collectDataIds);
    const allowlist = require('../fixtures/engine-ids/content-id-allowlist.json');
    const ignored = allowlist.ignoredTables.map(function (row) { return row.table; });
    const ids = new Set();
    Object.keys(tables).forEach(function (name) {
      if (ignored.some(function (table) { return name === table || name.indexOf(table + '.') === 0; })) return;
      tables[name].forEach(function (id) { if (typeof id === 'string' && id.length >= 3) ids.add(id); });
    });
    const quoted = [];
    quotedCounts(engineSources().filter(function (source) { return source.file === 'js/government_church_ai.js'; }))
      .forEach(function (count, key) {
        const id = key.split('\n')[1];
        if (ids.has(id)) quoted.push(id);
      });
    expect(quoted).toEqual([]);

    await startPreparedParityGame(page, HILL);
    await addHelpers(page);
    const r = await page.evaluate(function () {
      const s = FB.state, A = FB.churchAI, L = FB.churchLands, F = FB.churchFactions, shrine = 'hill_shrine_realm', rid = 'hill_cloister_realm';
      const cid = s.player.charId, out = {};
      // The player is the abbess.
      s.religiousHeads.hill_abbess_office = cid;
      s.localInstitutions.hill_abbess_seat.representativeId = cid;
      if (s.religiousHeadVacancies) delete s.religiousHeadVacancies.hill_abbess_office;
      FB.ecclesiasticalGovernment.sync(s, rid);
      s.turn = AI.now() * 90;
      Object.keys(s.realms).forEach(function (id) { if (s.realms[id].alive && s.realms[id].treasury) s.realms[id].treasury.gold = 1000; });
      const n = A.terms(s, shrine);
      out.numbers = [n.leaseMost, n.chances.lease, n.chances.protector, A.terms(s, rid),
        FB.governmentPowers.get(s, rid, 'church_choices').numbers.leaseMost, FB.realmIdForRulerCharacter(s, cid)];
      AI.assent('hill_keepers', shrine);
      const tenant = L.tenants(s, shrine)[0], household = s.player.gold;
      const made = A.season(s, shrine);
      out.lease = made && [made.id, made.done.provinceId, s.churchLands[shrine].counties[made.done.provinceId].tenant === tenant];
      // The mod's event comes to the abbess and has the town ask for its charter.
      const ev = FB.eventById('hill_town_oath');
      out.ready = [FB.eventPeriodEnabled(s, ev), FB.checkTrigger(s, ev.trigger, {})];
      const receipt = FB.resolveEventOption(s, ev, ev.options[0], {}, {});
      out.asked = [!!receipt, F.view(s, rid).groups.filter(function (g) { return g.id === 'town'; })[0].ask,
        FB.checkTrigger(s, ev.trigger, {}), F.charterOpen(s, rid)];
      out.said = receipt.impacts.filter(function (x) { return x.type === 'churchRule'; }).map(function (x) {
        return FB.eventImpactText(s, x, 'resolved');
      });
      out.household = s.player.gold - household;
      return out;
    });
    expect(r.numbers).toEqual([60, 100, 0, null, 50, 'hill_cloister_realm']);
    expect(r.lease).toEqual(['lease', 'hill_meadow', true]);
    expect(r.ready).toEqual([true, true]);
    expect(r.asked).toEqual([true, 'charter', false, false]);
    expect(r.said).toEqual(['The townspeople press for a charter']);
    expect(r.household).toBe(0);

    // On a phone the sheet leads with its actions and keeps the legal terms behind one toggle.
    await page.setViewportSize({ width:390, height:844 });
    await page.evaluate(function () { FB.ui.showEcclesiasticalGovernment('hill_cloister_realm'); });
    await expect(page.locator('[data-ecclesiastical-list]')).toBeVisible();
    const layout = await page.evaluate(function () {
      const list = document.querySelector('[data-ecclesiastical-list]'), first = list.children[0];
      const toggle = document.getElementById('ecclesiastical-legal-toggle');
      return { first:first.classList.contains('review-actions'),
        cards:Array.from(first.querySelectorAll('.actionbtn')).slice(0, 3).map(function (b) { return b.id; }),
        expanded:toggle.getAttribute('aria-expanded'), hidden:document.getElementById('ecclesiastical-legal').classList.contains('hidden'),
        tall:toggle.getBoundingClientRect().height >= 44, wide:list.scrollWidth > list.clientWidth + 1 };
    });
    expect(layout).toEqual({ first:true, cards:['ecclesiastical-lands', 'ecclesiastical-peace', 'ecclesiastical-factions'],
      expanded:'false', hidden:true, tall:true, wide:false });
    await expect(page.locator('#ecclesiastical-lands')).toContainText('Nobody protects these lands.');
    await expect(page.locator('#ecclesiastical-peace')).toContainText('No holy peace is proclaimed.');
    await expect(page.locator('#ecclesiastical-factions')).toContainText('Demands waiting for an answer: 1.');
    await expect(page.locator('[data-ecclesiastical-list]')).toContainText('Office and public money');
    await expect(page.locator('#ecclesiastical-person')).toBeVisible();
    await expect(page.locator('#ecclesiastical-legal')).toBeHidden();
    await page.locator('#ecclesiastical-legal-toggle').click();
    await expect(page.locator('#ecclesiastical-legal')).toBeVisible();
    await expect(page.locator('#ecclesiastical-legal')).toContainText('Vacancy powers');
    await expect(page.locator('#ecclesiastical-legal-toggle')).toHaveAttribute('aria-expanded', 'true');

    // Back from a power's sheet keeps the open terms and the card in focus.
    await page.locator('#ecclesiastical-factions').click();
    await expect(page.locator('[data-church-factions]')).toBeVisible();
    await page.locator('[data-modal-nav="back"]').click();
    await expect(page.locator('#ecclesiastical-factions')).toBeFocused();
    await expect(page.locator('#ecclesiastical-legal')).toBeVisible();
    await page.locator('#ecclesiastical-lands').click();
    await expect(page.locator('[data-church-lands]')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#ecclesiastical-lands')).toBeFocused();
    await expect(page.locator('#ecclesiastical-legal-toggle')).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#ecclesiastical-legal-toggle').click();
    await expect(page.locator('#ecclesiastical-legal')).toBeHidden();
  });
