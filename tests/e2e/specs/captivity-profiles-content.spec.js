'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, [
  'index.html',
  'data/captivity_profiles.js',
  'data/events_war.js',
  'data/intrigue.js',
  'data/bookmark_476_gaul_iberia.js',
  'data/bookmark_476_africa.js',
  'data/bookmark_476_outer.js',
  'data/bookmark_634_identities.js',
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

const CODE = 'RD12CAPTIVE-867-aethelred_wessex_867-winchester-m-Æthelred_I-standard';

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
  });
}

test('every legal tradition resolves a captivity profile and three traditions follow theirs', async function ({ page }, testInfo) {
  await openGame(page, testInfo);
  await beginWessex(page);

  const resolution = await page.evaluate(function () {
    const s = FB.state, p = s.player;
    const before = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
    const faults = FB.mods.validate({ name:'RD12 shipped check', captivityProfiles:FBDATA.captivityProfiles });
    const after = [JSON.stringify(FBDATA), FB.getRngState(), FB.getUidCounter()];
    const pure = before.every(function (v, i) { return v === after[i]; });

    const traditions = Object.keys(FBDATA.legalTraditions).sort();
    const savedGov = s.authority && s.authority.governments && s.authority.governments.mercia
      ? Object.assign({}, s.authority.governments.mercia) : null;
    const resolved = {};
    traditions.forEach(function (tid) {
      FB.authoritySetIdentity(s, 'mercia', {
        eliteCultureId:'english',
        eliteFaithId:'catholic',
        legalIdentityId:tid,
        tolerance:'tolerant',
        taxation:'equal',
        justicePolicy:'elite'
      });
      const prof = FB.captivityProfileFor(s, 'mercia', p.charId);
      resolved[tid] = {
        id:prof.id,
        ransomEvent:prof.events && prof.events.ransom,
        hasRansomEvent:!!(prof.events && prof.events.ransom && FB.eventById(prof.events.ransom)),
        settlement:prof.settlement
      };
    });
    if (s.authority && s.authority.governments) {
      if (savedGov) s.authority.governments.mercia = savedGov;
      else delete s.authority.governments.mercia;
    }

    return { faults:faults, pure:pure, traditions:traditions, resolved:resolved };
  });

  expect(resolution.faults).toEqual([]);
  expect(resolution.pure).toBe(true);
  expect(resolution.traditions.length).toBeGreaterThanOrEqual(19);
  resolution.traditions.forEach(function (tid) {
    const row = resolution.resolved[tid];
    expect(row, tid).toBeTruthy();
    expect(row.id, tid).toBe(tid === 'latin' ? 'default' : tid);
    expect(row.hasRansomEvent, tid + ' ransom event exists').toBe(true);
    expect(row.settlement.length, tid + ' has settlement options').toBeGreaterThan(0);
  });

  const captures = await page.evaluate(function () {
    const s = FB.state, p = s.player, me = s.chars[p.charId];
    me.childrenIds = [];
    const child = FB.makeCharacter(s, { name:'Eadgyth', sex:'f', culture:me.culture, religion:me.religion,
      born:s.date.year - 10, dyn:me.dyn, fatherId:me.id });
    me.childrenIds.push(child.id);

    function fight(rid) {
      FB.realmWars(s, 'player').forEach(function (war) { FB.endPlayerWar(s, true, war.id); });
      delete p.flags.in_prison;
      delete p.captivityProfileId;
      FB.registerOrdinaryWar(s, 'player', { enemy:rid, target:p.provs[0], wins:0,
        losses:1, seasons:1, defending:true, casus:{ type:'conquest' } });
      s.eventQueue = [];
    }

    function queuedIds() {
      return (s.eventQueue || []).map(function (ev) { return ev.id; });
    }

    function choose(id, index) {
      const item = (s.eventQueue || []).filter(function (row) { return row.id === id; })[0];
      const ev = FB.eventById(id);
      s.eventQueue = s.eventQueue.filter(function (row) { return row !== item; });
      return FB.resolveEventOption(s, ev, ev.options[index], item.ctx);
    }

    const courts = Object.keys(s.realms).sort().filter(function (rid) {
      return rid !== 'player' && s.realms[rid].alive;
    });
    function findCourt(tid) {
      return courts.filter(function (rid) {
        return FB.captivityProfileFor(s, rid, p.charId).id === tid;
      })[0];
    }

    const out = {};

    /* 1. Byzantine: hostage settlement */
    const byzRid = findCourt('byzantine');
    if (!byzRid) throw new Error('No Byzantine-law court found');
    FB.seedRng(12001);
    fight(byzRid);
    for (let i = 0; i < 60 && !p.flags.in_prison; i++) FB.maybeCapturePlayer(s, true);
    out.byzantine = {
      profileId:p.captivityProfileId,
      queued:queuedIds(),
      hasRansom:queuedIds().indexOf('prison_ransom_byzantine') >= 0
    };
    choose('prison_ransom_byzantine', 1);
    out.byzantine.freedByHostage = !p.flags.in_prison;
    out.byzantine.hostageHeld = !!FB.intrigueCaptivityOf(s, child.id);

    /* 2. Muslim: seasonal authority loss & exchange release event */
    const musRid = findCourt('muslim');
    if (!musRid) throw new Error('No Muslim-law court found');
    FB.seedRng(12002);
    fight(musRid);
    for (let i = 0; i < 60 && !p.flags.in_prison; i++) FB.maybeCapturePlayer(s, true);
    s.council.authority = 50;
    out.muslim = {
      profileId:p.captivityProfileId,
      hasRansom:queuedIds().indexOf('prison_ransom_muslim') >= 0
    };
    for (let t = 0; t < 20 && p.flags.in_prison; t++) {
      delete p.captivitySeasonTurn;
      FB.warCaptivityTick(s);
    }
    out.muslim.released = !p.flags.in_prison;
    out.muslim.hasReleaseEvent = queuedIds().indexOf('prison_release_exchange') >= 0;

    /* 3. Customary: coin ransom settlement */
    const custRid = findCourt('customary');
    if (!custRid) throw new Error('No Customary-law court found');
    FB.seedRng(12003);
    fight(custRid);
    p.gold = 500;
    for (let i = 0; i < 60 && !p.flags.in_prison; i++) FB.maybeCapturePlayer(s, true);
    out.customary = {
      profileId:p.captivityProfileId,
      hasRansom:queuedIds().indexOf('prison_ransom_customary') >= 0
    };
    const goldBefore = p.gold;
    choose('prison_ransom_customary', 0);
    out.customary.paidCoin = goldBefore - p.gold > 0;
    out.customary.freedByCoin = !p.flags.in_prison;

    return out;
  });

  expect(captures.byzantine).toEqual({
    profileId:'byzantine',
    queued:expect.arrayContaining(['prison_ransom_byzantine']),
    hasRansom:true,
    freedByHostage:true,
    hostageHeld:true
  });
  expect(captures.muslim).toEqual({
    profileId:'muslim',
    hasRansom:true,
    released:true,
    hasReleaseEvent:true
  });
  expect(captures.customary).toEqual({
    profileId:'customary',
    hasRansom:true,
    paidCoin:true,
    freedByCoin:true
  });
});
