'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/captivity_profiles.js',
  'data/technology.js',
  'data/map_data.js',
  'data/intrigue.js',
  'data/events_war.js',
  'data/starts_york_wessex_867.js',
  'js/wars.js',
  'js/world.js',
  'js/mods.js',
  'js/events.js',
  'js/justice.js',
  'js/intrigue.js',
  'js/rise_paths.js'
]);
const { test, expect } = require('../support/fixture');
const { openGame } = require('../support/game/navigation');
const { openGameWithMods } = require('../support/game/stored-mod');

/* Captivity profiles (docs/designs/descent.md): the default row plays as the
   capture and ransom rules did before it, and imported rows change the odds,
   the ransom forms, the release and the captor's treatment. */

const gameRoot = path.resolve(__dirname, '..', '..', '..');
const CODE = 'CAPTIVE-867-aethelred_wessex_867-winchester-m-Æthelred_I-standard';

/* The landed king of Wessex, paused on the first day. */
async function beginWessex(page) {
  const fullStart = page.locator('#btn-choose-beginning');
  if (await fullStart.isVisible()) await fullStart.click();
  else await page.getByRole('button', { name:'New Game', exact:true }).click();
  await page.locator('#btn-bm-seed').click();
  await page.locator('#ng-seed').fill(CODE);
  await page.locator('#ng-seed').press('Enter');
  await expect(page.locator('#chargen:not(.hidden)')).toBeVisible();
  await page.getByRole('button', { name:'Begin Your Story', exact:true }).click({ timeout:30 * 1000 });
  await page.getByRole('button', { name:'Begin', exact:true }).click();
  await expect(page.locator('#genmodal')).toHaveClass(/hidden/);
  await page.evaluate(function () {
    FB.game.setPaused(true);
    FB.game.uiPrefs.hideTips = true;
    FB.game.uiPrefs.hideBeginnerHints = true;
    delete FB.state.player.flags.tutorial;
    if (!FB.state.council) FB.state.council = { authority:50 };
    window.__captivity = {
      /* one campaign against this court, in place of any other */
      fight:function (rid) {
        const s = FB.state;
        FB.realmWars(s, 'player').forEach(function (war) { FB.endPlayerWar(s, true, war.id); });
        delete s.player.flags.in_prison;
        const war = FB.registerOrdinaryWar(s, 'player', { enemy:rid, target:s.player.provs[0], wins:0,
          losses:1, seasons:1, defending:true, casus:{ type:'conquest' } });
        if (!war || !s.player.war) throw new Error('No campaign against ' + rid);
        s.eventQueue = [];
      },
      /* the queued event with its options' readiness and previewed text */
      event:function (id) {
        const s = FB.state;
        const item = (s.eventQueue || []).filter(function (row) { return row.id === id; })[0];
        if (!item) return null;
        const ev = FB.eventById(id);
        return { item:item, ev:ev,
          ready:ev.options.map(function (option) {
            return FB.eventOptionStatus(s, ev, option, item.ctx).ready;
          }),
          texts:ev.options.map(function (option) {
            const texts = [];
            FB.previewEventOption(s, ev, option, item.ctx).sections.forEach(function (section) {
              section.impacts.forEach(function (record) {
                texts.push(FB.eventImpactText(s, record, 'preview'));
              });
            });
            return texts.join(' | ');
          }) };
      },
      choose:function (id, index) {
        const found = window.__captivity.event(id), s = FB.state;
        s.eventQueue = s.eventQueue.filter(function (row) { return row !== found.item; });
        return FB.resolveEventOption(s, found.ev, found.ev.options[index], found.item.ctx);
      },
      season:function () {
        delete FB.state.player.captivitySeasonTurn;
        FB.warCaptivityTick(FB.state);
      }
    };
  });
}

/* Thirty captures from one stream, each then ransomed or waited out, and one
   county signed away. Runs in the page. */
function playCaptivity() {
  const s = FB.state, p = s.player, me = s.chars[p.charId], C = window.__captivity;
  C.fight('mercia');
  FB.seedRng(867006);
  const rows = [], tally = { escapedRout:0, taken:0, paid:0, released:0, held:0, hurt:0 };
  let offered = null;
  for (let i = 0; i < 30; i++) {
    delete p.flags.in_prison;
    delete p.captiveWarId;
    p.gold = i % 9 === 3 ? 10 : 500;
    me.health = 8;
    s.council.authority = 50;
    s.eventQueue = [];
    FB.maybeCapturePlayer(s, i % 2 === 1);
    const row = { taken:!!p.flags.in_prison, rng:FB.getRngState() >>> 0 };
    rows.push(row);
    if (!row.taken) { tally.escapedRout++; continue; }
    tally.taken++;
    if (!offered) {
      const event = C.event('prison_ransom');
      offered = { ready:event.ready, texts:event.texts };
    }
    row.canPay = FB.fns.prison_can_pay(s);
    row.canCede = FB.fns.prison_can_cede(s);
    if (i % 3 === 0 && row.canPay) {
      const before = p.gold;
      FB.fns.prison_pay(s);
      row.paid = before - p.gold;
      tally.paid++;
      continue;
    }
    row.seasons = [];
    for (let n = 0; n < 4 && p.flags.in_prison; n++) {
      C.season();
      row.seasons.push([!!p.flags.in_prison, me.health, s.council.authority, FB.getRngState() >>> 0]);
    }
    if (p.flags.in_prison) tally.held++; else tally.released++;
    if (me.health < 8) tally.hurt++;
  }
  const counties = p.provs.length;
  delete p.flags.in_prison;
  for (let tries = 0; tries < 40 && !p.flags.in_prison; tries++) FB.maybeCapturePlayer(s, true);
  FB.fns.prison_cede_land(s);
  return { rows:rows, tally:tally, offered:offered, ceded:counties - p.provs.length,
    free:!p.flags.in_prison, saved:p.captivityProfileId === undefined,
    rng:FB.getRngState() >>> 0, uid:FB.getUidCounter(), state:JSON.stringify(FB.state) };
}

/* js/wars.js without the captivity region, which leaves the js/world.js rules
   in force, and no captivity table. */
async function serveEarlierSources(page) {
  const text = fs.readFileSync(path.join(gameRoot, 'js/wars.js'), 'utf8').replace(/\r\n/g, '\n');
  const begin = '  /* ===== Revolts and descent: captivity profiles =====';
  const end = '  /* ===== end captivity profiles ===== */\n';
  const from = text.indexOf(begin), to = text.indexOf(end);
  expect(from, 'the captivity region opens').toBeGreaterThanOrEqual(0);
  expect(to, 'the captivity region closes').toBeGreaterThan(from);
  const earlier = text.slice(0, from) + text.slice(to + end.length);
  function script(body) {
    return function (route) { return route.fulfill({ contentType:'application/javascript', body:body }); };
  }
  await page.route('**/js/wars.js', script(earlier));
  await page.route('**/data/captivity_profiles.js', script(''));
}

async function fixedScenarios(page, testInfo, earlier) {
  if (earlier) await serveEarlierSources(page);
  await openGame(page, testInfo);
  await beginWessex(page);
  const present = await page.evaluate(function () { return !!FB.captivityProfileFor; });
  expect(present, earlier ? 'the earlier sources ran' : 'the current sources ran').toBe(!earlier);
  const run = await page.evaluate(playCaptivity);
  run.sha256 = crypto.createHash('sha256').update(run.state).digest('hex');
  delete run.state;
  await testInfo.attach((earlier ? 'earlier' : 'current') + '-captivity', {
    body:JSON.stringify(run, null, 2), contentType:'application/json'
  });
  return run;
}

test.describe.serial('the default captivity profile', function () {
  let before = null;
  test('fixed captures under the earlier sources', async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
    before = await fixedScenarios(page, testInfo, true);
    expect(before.tally.escapedRout, 'some leaders cut their way out').toBeGreaterThan(0);
    expect(before.tally.taken).toBeGreaterThan(5);
    expect(before.tally.paid).toBeGreaterThan(0);
    expect(before.tally.released).toBeGreaterThan(0);
    expect(before.tally.hurt).toBeGreaterThan(0);
    expect(before.ceded).toBe(1);
    expect(before.free).toBe(true);
  });
  test('reproduces capture, escape, ransom and release exactly', async function ({ page }, testInfo) {
    test.skip(!testInfo.project.name.endsWith('-served'), 'Script replacement needs the served origin.');
    expect(before, 'the earlier run came first').toBeTruthy();
    const current = await fixedScenarios(page, testInfo, false);
    expect(current).toEqual(before);
  });
});

function quiet(id, title, options) {
  return { id:id, title:title, trigger:{ never:true }, text:title + '.', options:options };
}
function custody(id, title, options) {
  return Object.assign(quiet(id, title, options),
    { wartime:true, warStatus:true, contextValidator:'prison_still' });
}
function option(label, require, effect) {
  const out = { label:label, effects:{ custom:effect } };
  if (require) out.require = { custom:require };
  return out;
}

/* Profiles keyed by legal tradition: new ransom forms and release odds. */
const TRADITION_MOD = {
  name:'Captivity by tradition',
  events:[
    custody('mod_hostage_terms', 'Terms among kin', [
      option('Pay the price.', 'prison_can_pay', 'prison_pay'),
      option('Leave a hostage.', 'prison_can_hostage', 'prison_give_hostage'),
      option('Sign over land.', 'prison_can_cede', 'prison_cede_land')
    ]),
    quiet('mod_free_again', 'Free again', [{ label:'Ride home.', effects:{} }])
  ],
  captivityProfiles:{
    latin:{ capture:{ base:1, encircled:1 }, escape:{ cap:0, floor:0 },
      ransomByTier:[0, 0, 0, 11, 22, 33, 44, 55], release:{ seasonChance:0, cap:0 },
      health:{ chance:1, loss:3 }, authorityLoss:7, settlement:['coin', 'hostages'],
      events:{ ransom:'mod_hostage_terms' } },
    muslim:{ release:{ seasonChance:1, cap:1 }, events:{ release:'mod_free_again' } },
    byzantine:{ authorityLoss:3 },
    customary:{ authorityLoss:4 },
    late_roman:{ authorityLoss:5 },
    gothic_custom:{ authorityLoss:6 }
  }
};

test('a JSON mod keys ransom forms and release odds to legal traditions', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, [JSON.stringify(TRADITION_MOD)]);
  const admission = await page.evaluate(function () {
    function snapshot() {
      return [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
    }
    const bad = {
      'captivityProfiles.latin.settlement':{ latin:{ settlement:['tribute'] } },
      'captivityProfiles.latin.events.ransom':{ latin:{ events:{ ransom:'mod_no_such_event' } } },
      'captivityProfiles.latin.release.seasonChance':{ latin:{ release:{ seasonChance:2 } } },
      'captivityProfiles.latin.mutiny':{ latin:{ mutiny:1 } },
      'captivityProfiles.latin.treatments[0].raidProfile':{ latin:{ treatments:[
        { id:'sale', event:'mod_free_again', chance:1, raidProfile:'mod_nobody' }] } },
      'captivityProfiles.mod_unkeyed':{ mod_unkeyed:{ authorityLoss:1 } },
      'captivityProfiles.default':{ default:{ settlement:['coin'] } }
    };
    const before = snapshot();
    const refused = Object.keys(bad).map(function (at) {
      const faults = FB.mods.validate({ name:'Bad terms', captivityProfiles:bad[at] }).join(' ');
      return { at:at, named:faults.indexOf(at) >= 0 ? true : faults };
    });
    const after = snapshot();
    return { refused:refused, pure:before.every(function (part, i) { return part === after[i]; }),
      review:FBDATA.techImpactReviews.features.captivity_profiles.mode };
  });
  admission.refused.forEach(function (row) { expect(row.named, row.at).toBe(true); });
  expect(admission.pure, 'validation leaves the catalogue, RNG and uid untouched').toBe(true);
  expect(admission.review).toBe('none');

  await beginWessex(page);
  const latin = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], C = window.__captivity;
    C.fight('mercia');
    me.childrenIds = [];
    [['Alda', 12], ['Berin', 8], ['Cyne', 3]].forEach(function (child) {
      const c = FB.makeCharacter(s, { name:child[0], sex:'f', culture:me.culture, religion:me.religion,
        born:s.date.year - child[1], dyn:me.dyn, fatherId:me.id });
      me.childrenIds.push(c.id);
    });
    p.gold = 500;
    const resolved = FB.captivityProfileFor(s, 'mercia', p.charId);
    FB.maybeCapturePlayer(s, false);
    const event = C.event('mod_hostage_terms');
    const out = { tier:p.tier, row:resolved.id, settlement:resolved.settlement, saved:p.captivityProfileId,
      taken:!!p.flags.in_prison, ready:event && event.ready, texts:event && event.texts,
      price:FB.money(resolved.ransomByTier[p.tier]) };

    s.council.authority = 50;
    me.health = 8;
    C.season();
    out.season = [!!p.flags.in_prison, me.health, s.council.authority];

    FB.save.restore(JSON.parse(FB.save.serialize()));
    const t = FB.state, head = t.chars[t.player.charId];
    out.restored = [t.player.captivityProfileId, !!t.player.flags.in_prison];
    t.council.authority = 50;
    C.season();
    out.restoredAuthority = t.council.authority;
    /* a captive saved without a row id reads the default row */
    delete t.player.captivityProfileId;
    t.council.authority = 50;
    C.season();
    out.unmarkedAuthority = t.council.authority;
    t.player.flags.in_prison = 1;
    t.player.captivityProfileId = 'latin';

    C.choose('mod_hostage_terms', 1);
    const held = head.childrenIds.map(function (id) {
      const record = FB.intrigueCaptivityOf(t, id);
      return record ? [t.chars[id].name, record.source] : null;
    }).filter(Boolean);
    out.hostage = { free:!t.player.flags.in_prison, row:t.player.captivityProfileId === undefined, held:held };
    t.realms.mercia.ruler.generation++;
    if (t.realms.mercia.succession) t.realms.mercia.succession.rulerGeneration++;
    FB.intrigueRealmSuccession(t, 'mercia');
    out.sentHome = head.childrenIds.every(function (id) { return !FB.intrigueCaptivityOf(t, id); });

    t.eventQueue = [];
    t.player.gold = 500;
    FB.maybeCapturePlayer(t, false);
    C.choose('mod_hostage_terms', 0);
    out.paid = [500 - t.player.gold, !t.player.flags.in_prison];
    return out;
  });
  expect(latin.row).toBe('latin');
  expect(latin.settlement).toEqual(['coin', 'hostages']);
  expect(latin.saved).toBe('latin');
  expect(latin.taken).toBe(true);
  expect(latin.ready, 'coin and a hostage are offered, land is not').toEqual([true, true, false]);
  expect(latin.texts[0]).toContain(latin.price);
  expect(latin.texts[1]).toContain('Berin');
  expect(latin.season, 'no release, three health and seven authority lost').toEqual([true, 5, 43]);
  expect(latin.restored).toEqual(['latin', true]);
  expect(latin.restoredAuthority).toBe(43);
  expect(latin.unmarkedAuthority).toBe(48);
  expect(latin.hostage).toEqual({ free:true, row:true, held:[['Berin', 'hostage']] });
  expect(latin.sentHome).toBe(true);
  expect(latin.paid).toEqual([[0, 0, 0, 11, 22, 33, 44, 55][latin.tier], true]);

  const others = await page.evaluate(function () {
    const s = FB.state, p = s.player, C = window.__captivity;
    const courts = Object.keys(s.realms).sort().filter(function (rid) {
      return rid !== 'player' && s.realms[rid].alive;
    });
    const muslim = courts.filter(function (rid) {
      return FB.captivityProfileFor(s, rid, p.charId).id === 'muslim';
    })[0];
    if (!muslim) throw new Error('No court keeps Islamic law.');
    C.fight(muslim);
    for (let tries = 0; tries < 60 && !p.flags.in_prison; tries++) FB.maybeCapturePlayer(s, true);
    const out = { saved:p.captivityProfileId, ransom:!!C.event('prison_ransom') };
    C.season();
    out.free = !p.flags.in_prison;
    out.row = p.captivityProfileId === undefined;
    out.release = !!C.event('mod_free_again');

    /* A court without its ruler's record resolves from the compact realm
       entry. Living courts hold that record, so set each link aside, read the
       court both ways and put it back: the row matches, and asking creates
       nobody and draws nothing. Only a ruler who shares the court's faith and
       rules it as their own realm has a compact entry that says the same. */
    function stamp() {
      return [Object.keys(s.chars).length, FB.getRngState(), FB.getUidCounter()].join();
    }
    const differ = [], rows = {};
    let compared = 0, pure = true;
    courts.forEach(function (rid) {
      const line = s.realms[rid].succession;
      const member = line && line.members && line.members[line.rulerMemberId];
      const ruler = FB.realmRulerCharacterSnapshot(s, rid);
      if (!member || !ruler || ruler.id !== member.charId ||
          ruler.religion !== FB.realmReligionId(s, rid) ||
          FB.realmIdForRulerCharacter(s, ruler.id) !== rid) return;
      const met = FB.captivityProfileFor(s, rid, p.charId).id;
      delete member.charId;
      if (!FB.realmRulerCharacterSnapshot(s, rid)) {
        const before = stamp();
        const unmet = FB.captivityProfileFor(s, rid, p.charId).id;
        pure = pure && stamp() === before;
        compared++;
        rows[met] = true;
        if (unmet !== met) differ.push([rid, unmet, met]);
      }
      member.charId = ruler.id;
    });
    out.pure = pure;
    out.compared = compared;
    out.rows = Object.keys(rows).length;
    out.differ = differ;
    return out;
  });
  expect(others.saved).toBe('muslim');
  expect(others.ransom, 'the default ransom event is inherited').toBe(true);
  expect(others.free, 'release is certain under this row').toBe(true);
  expect(others.row).toBe(true);
  expect(others.release).toBe(true);
  expect(others.pure).toBe(true);
  expect(others.compared).toBeGreaterThan(20);
  expect(others.rows).toBeGreaterThan(2);
  expect(others.differ).toEqual([]);
});

/* A culture default with land-only terms and two treatments. */
const CULTURE_MOD = {
  name:'Marcher captivity',
  events:[
    custody('mod_march_terms', 'Terms on the march', [
      option('Pay the price.', 'prison_can_pay', 'prison_pay'),
      option('Sign over land.', 'prison_can_cede', 'prison_cede_land')
    ]),
    custody('mod_vows', 'A cell among monks', [option('Take the vows and go.', null, 'prison_release')]),
    custody('mod_market', 'The dealers arrive', [
      option('Be led away.', 'prison_sale_open', 'prison_sell')
    ])
  ],
  captivityProfiles:{
    mod_marcher_custom:{ cultures:['english'], capture:{ base:1, encircled:1 },
      escape:{ cap:0, floor:0 }, settlement:['land'],
      treatments:[
        { id:'sale', event:'mod_market', chance:1, raidProfile:'northmen' },
        { id:'cloister', event:'mod_vows', chance:1 }
      ],
      events:{ ransom:'mod_march_terms' } }
  }
};

test('a JSON mod gives a culture its own terms and treatments', async function ({ page }, testInfo) {
  await openGameWithMods(page, testInfo, [JSON.stringify(CULTURE_MOD)]);
  await beginWessex(page);
  const result = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId], C = window.__captivity;
    C.fight('mercia');
    FB.spousesSnapshot(s, me).forEach(function (spouse) { spouse.spouseId = null; });
    me.spouseId = null;
    const child = FB.makeCharacter(s, { name:'Alda', sex:'f', culture:me.culture, religion:me.religion,
      born:s.date.year - 2, dyn:me.dyn });
    me.childrenIds = [child.id];
    me.born = s.date.year - 20;
    p.gold = 500;
    FB.maybeCapturePlayer(s, false);
    const terms = C.event('mod_march_terms');
    const out = { row:p.captivityProfileId, ready:terms.ready,
      parent:{ sale:!!C.event('mod_market'), vows:!!C.event('mod_vows') } };
    out.freedText = C.event('mod_vows').texts[0];
    C.choose('mod_vows', 0);
    out.freed = [!p.flags.in_prison, p.captivityProfileId === undefined];

    /* alone, the same captive is one the existing captive sale would take */
    me.childrenIds = [];
    s.eventQueue = [];
    FB.maybeCapturePlayer(s, false);
    const market = C.event('mod_market');
    out.alone = { sale:!!market, vows:!!C.event('mod_vows') };
    if (market) {
      const destination = FB.risePaths.captiveSale(s, 'northmen').destinationId;
      out.saleReady = market.ready;
      out.saleText = market.texts[0];
      out.county = FB.world.byId[destination].name;
      C.choose('mod_market', 0);
      out.sold = { tier:p.tier, counties:p.provs.length, moved:p.provinceId === destination,
        flag:!!p.flags.slave_soldier, captive:!!p.flags.in_prison, row:p.captivityProfileId === undefined,
        wars:FB.realmWars(s, 'player').length };
    }
    return out;
  });
  expect(result.row).toBe('mod_marcher_custom');
  expect(result.ready, 'only land is offered').toEqual([false, true]);
  expect(result.parent, 'a parent is not sold, and the next treatment applies')
    .toEqual({ sale:false, vows:true });
  expect(result.freedText).toContain('Go free without a ransom');
  expect(result.freed).toEqual([true, true]);
  expect(result.alone).toEqual({ sale:true, vows:false });
  expect(result.saleReady).toEqual([true]);
  expect(result.saleText).toContain(result.county);
  expect(result.sold).toEqual({ tier:0, counties:0, moved:true, flag:true, captive:false, row:true, wars:0 });
});
