'use strict';
const { dependsOnRuntime } = require('../support/runtime-dependencies');
dependsOnRuntime(__filename, ['data/events_war.js', 'js/ui_modals.js',
  'js/ui_misc.js', 'js/i18n.js', 'js/events.js', 'js/wars.js', 'js/keys.js', 'css/style.css',
  'js/lexicon.js', 'data/lexicons.js', 'js/systems.js', 'data/systems.js', 'data/cultures.js']);
const { test, expect } = require('../support/fixture');
const { startWarSafety } = require('../support/game/war-safety');

for (const compact of [false, true]) {
  test('war instructions use ' + (compact ? 'a compact disclosure' : 'a hover and focus tooltip'),
    async function ({ page }, testInfo) {
      await page.setViewportSize(compact ? { width:390, height:844 } : { width:1280, height:900 });
      await startWarSafety(page, testInfo);
      const result = await page.evaluate(function () {
        const s = FB.state, ev = FB.eventById('war_muster');
        const ctx = FB.warEventContext(s, {});
        const explanation = FB.eventText(s, s.player.charId, ev, 'desc', ctx);
        const narrative = FB.eventText(s, s.player.charId, ev, 'text', ctx);
        FB.ui.runEvents([{ id:ev.id, ctx:ctx }]);
        return { narrative:narrative, explanation:explanation };
      });
      expect(result.narrative).not.toContain('move a host');
      expect(result.explanation).toContain('move a host');
      expect(result.explanation).not.toContain('{target}');
      const card = page.locator('[data-event-background]');
      const details = page.locator('#event-background-details');
      await expect(card).toBeVisible();
      await expect(details).toBeHidden();
      await expect(page.locator('#ev-options')).toContainText('Use the current muster');
      if (compact) {
        const button = card.locator('.settcard-info');
        await button.click();
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        await expect(details).toBeVisible();
        await expect(details).toHaveText(result.explanation);
        await button.focus();
        await page.keyboard.press('Enter');
        await expect(details).toBeHidden();
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await page.keyboard.press('Space');
        await expect(details).toBeVisible();
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        expect(await page.evaluate(function () {
          return FB.state.log.filter(function (entry) {
            return entry.receipt && entry.receipt.eventId === 'war_muster';
          }).length;
        })).toBe(0);
      } else {
        await card.hover();
        await expect(page.locator('#tooltip')).toBeVisible();
        await expect(page.locator('#tooltip')).toContainText(result.explanation);
        await page.mouse.move(0, 0);
        await card.focus();
        await expect(page.locator('#tooltip')).toBeVisible();
        await expect(page.locator('#tooltip')).toContainText(result.explanation);
        await expect(details).toBeHidden();
      }
      const prose = await page.evaluate(function () {
        return ['war_muster', 'war_enforcement_defense', 'war_grain_seller'].map(function (id) {
          const ev = FB.eventById(id);
          return { text:ev.text, desc:ev.desc };
        });
      });
      expect(prose.every(function (ev) { return !!ev.desc; })).toBe(true);
      expect(prose[1].text).not.toContain('50 prestige');
      expect(prose[1].desc).toContain('50 prestige');
      expect(prose[2].text).not.toContain('refill');
      expect(prose[2].desc).toContain('refills');
    });
}

test('war pack period literals fixture stays zero outside allowlisted Crusade forms',
  async function ({}, testInfo) {
    test.skip(testInfo.project.name !== 'chromium-served',
      'Static war-pack literal check runs once.');
    const fs = require('fs');
    const path = require('path');
    const { evaluatePackLiterals, loadEventPack, scanEventsForPeriodLiterals } =
      require('../support/event-text');
    const fixture = JSON.parse(fs.readFileSync(
      path.resolve(__dirname, '..', 'fixtures', 'event-literals', 'war.json'), 'utf8'));
    const result = evaluatePackLiterals('war', loadEventPack('war'), fixture);
    expect(result.problems).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.counts).toEqual({});
    // The tonsure offer names no period word, so it needs no allowlist row.
    const tonsure = loadEventPack('war').filter(function (ev) { return ev.id === 'prison_treatment_cloister'; });
    expect(tonsure.length).toBe(1);
    expect(scanEventsForPeriodLiterals(tonsure).rawCounts).toEqual({});
    expect(fixture.allowlist.map(function (entry) {
      return entry.event + ':' + entry.word;
    }).sort()).toEqual(['ghw_called:crusade', 'ghw_muster_complete:crusade']);
  });

test('war events gate vassal-host service, use gambling abstentions and adapt terms by period',
  async function ({ page }, testInfo) {
    const ids = await startWarSafety(page, testInfo);
    const result = await page.evaluate(function (ids) {
      const s = FB.state, p = s.player, me = s.chars[p.charId];
      const hostIds = ['host_battle', 'host_camp', 'host_discipline'];
      const oldChance = FB.chance;
      const oldLiege = p.liege, oldRealmLiege = s.realms.player.liege;
      const oldFlag = p.flags.with_liege_host;
      const oldReligion = me.religion;
      let hostGates, campFiresFaiths, medievalText, lateText;
      try {
        FB.chance = function () { return true; };
        p.liege = ids.liege;
        s.realms.player.liege = ids.liege;
        p.flags.with_liege_host = 1;
        FB.registerOrdinaryWar(s, ids.liege, {
          enemy:ids.other, target:s.realms[ids.other].capital
        });
        const late = JSON.parse(JSON.stringify(s));
        late.start = Object.assign({}, s.start, {
          id:'period_476_probe', era:'late_antique', year:476, defaultGovernment:'roman_civic'
        });
        FB.authoritySetGovernment(late, 'player', 'roman_civic');
        FB.authoritySetGovernment(late, ids.liege, 'roman_civic');
        const nonVassal = JSON.parse(JSON.stringify(s));
        nonVassal.player.liege = null;
        nonVassal.realms.player.liege = null;

        hostGates = hostIds.map(function (id) {
          const ev = FB.eventById(id);
          return {
            id:id,
            systems:ev.systems || [],
            isVassal:ev.trigger && ev.trigger.isVassal,
            enabled867:FB.systemContentEnabled(s, ev) && FB.checkTrigger(s, ev.trigger, {}),
            enabledNonVassal:FB.checkTrigger(nonVassal, ev.trigger, {}),
            enabledLate:FB.systemContentEnabled(late, ev)
          };
        });
        const cleanupEv = FB.eventById('liege_war_ends');
        const lateNoWar = JSON.parse(JSON.stringify(late));
        lateNoWar.player.liege = null;
        lateNoWar.realms.player.liege = null;
        hostGates.push({
          id:'liege_war_ends',
          systems:cleanupEv.systems || [],
          isVassal:cleanupEv.trigger && cleanupEv.trigger.isVassal,
          enabledLateNoLiege:FB.systemContentEnabled(lateNoWar, cleanupEv) &&
            FB.checkTrigger(lateNoWar, cleanupEv.trigger, {})
        });

        const campFires = FB.eventById('camp_fires');
        const faiths = ['catholic', 'norse_pagan', 'jewish', 'zoroastrian', 'sunni', 'shia'];
        campFiresFaiths = {
          require:campFires.options[0].require,
          visible:faiths.reduce(function (out, fid) {
            me.religion = fid;
            out[fid] = FB.eventOptionStatus(s, campFires, campFires.options[0], {}).visible;
            return out;
          }, {})
        };
        me.religion = oldReligion;

        const ctx = Object.assign(FB.warEventContext(s, {}), {
          peaceDeadline:'Autumn 868',
          cname:'London',
          rulername:'King Alfred',
          grantSettlement:'Westminster',
          grantRevenue:10,
          grantUpkeep:2,
          grantDues:3,
          grantNet:5,
          grantTaxShare:20,
          grantLevyShare:25
        });
        const probes = [
          ['war_peace_demand', 'title'],
          ['war_peace_demand', 'text'],
          ['war_peace_demand', 'options.1.desc'],
          ['war_muster', 'options.1.desc'],
          ['war_muster', 'options.1.effects.log'],
          ['war_enforcement_defense', 'title'],
          ['war_enforcement_defense', 'text'],
          ['war_defense_muster', 'options.1.desc'],
          ['war_defense_muster', 'options.1.effects.log'],
          ['war_council', 'options.0.desc'],
          ['war_submission_offer', 'text'],
          ['prison_ransom', 'options.1.desc'],
          ['prison_ransom', 'options.1.effects.log'],
          ['host_battle', 'text'],
          ['host_battle', 'options.0.success.text'],
          ['host_battle', 'options.0.failure.text'],
          ['liege_war_ends', 'text'],
          ['liege_war_ends', 'options.0.effects.log'],
          ['military_barony_victory', 'text'],
          ['military_barony_victory', 'options.0.desc'],
          ['military_barony_victory', 'options.1.desc'],
          ['military_barony_victory', 'options.1.effects.log'],
          ['field_battle_won_steel', 'text'],
          ['field_battle_lost_steel', 'text']
        ];
        function renderAll(state) {
          return probes.reduce(function (out, pair) {
            const ev = FB.eventById(pair[0]);
            out[pair[0] + ':' + pair[1]] = FB.eventText(state, state.player.charId, ev, pair[1], ctx);
            return out;
          }, {});
        }
        medievalText = renderAll(s);
        lateText = renderAll(late);
      } finally {
        FB.chance = oldChance;
        p.liege = oldLiege;
        s.realms.player.liege = oldRealmLiege;
        if (oldFlag === undefined) delete p.flags.with_liege_host;
        else p.flags.with_liege_host = oldFlag;
        me.religion = oldReligion;
      }
      return {
        hostGates:hostGates,
        campFiresFaiths:campFiresFaiths,
        medievalText:medievalText,
        lateText:lateText
      };
    }, ids);

    expect(result.hostGates.slice(0, 3)).toEqual([
      { id:'host_battle', systems:['feudal_service'], isVassal:true, enabled867:true, enabledNonVassal:false, enabledLate:false },
      { id:'host_camp', systems:['feudal_service'], isVassal:true, enabled867:true, enabledNonVassal:false, enabledLate:false },
      { id:'host_discipline', systems:['feudal_service'], isVassal:true, enabled867:true, enabledNonVassal:false, enabledLate:false }
    ]);
    expect(result.hostGates[3]).toEqual({
      id:'liege_war_ends', systems:[], isVassal:undefined, enabledLateNoLiege:true
    });

    expect(result.campFiresFaiths.require).toEqual({ notFaithProps:{ abstentions:'gambling' } });
    expect(result.campFiresFaiths.visible).toEqual({
      catholic:true, norse_pagan:true, jewish:true, zoroastrian:true, sunni:false, shia:false
    });

    Object.keys(result.medievalText).forEach(function (key) {
      expect(result.medievalText[key], key).not.toMatch(/\{[Tt]erm:/);
      expect(result.lateText[key], key).not.toMatch(/\{[Tt]erm:/);
    });
    expect(result.medievalText['war_peace_demand:title']).toBe('The liege demands peace');
    expect(result.medievalText['war_enforcement_defense:title']).toBe('The Liege Enforces the Peace');
    expect(result.medievalText['war_muster:options.1.desc']).toContain('greater levy');
    expect(result.medievalText['war_muster:options.1.effects.log']).toBe('Called a great levy to war.');
    expect(result.medievalText['war_defense_muster:options.1.effects.log']).toBe('Called a great levy to the defense.');
    expect(result.medievalText['war_council:options.0.desc']).toContain('in one county.');
    expect(result.medievalText['war_submission_offer:text']).toContain('The herald of ');
    expect(result.medievalText['prison_ransom:options.1.desc']).toContain('A border county signs');
    expect(result.medievalText['prison_ransom:options.1.effects.log']).toBe('Ceded a county as ransom.');
    expect(result.medievalText['host_battle:text']).toContain('The liege’s war');
    expect(result.medievalText['host_battle:options.0.success.text']).toContain('The liege marks it');
    expect(result.medievalText['host_battle:options.0.failure.text']).toContain('in the liege’s cause');
    expect(result.medievalText['liege_war_ends:text']).toContain('The liege’s war is done.');
    expect(result.medievalText['liege_war_ends:options.0.effects.log']).toBe('Came home from the liege’s war.');
    expect(result.medievalText['military_barony_victory:text']).toContain('The county fort stays with the count.');
    expect(result.medievalText['military_barony_victory:options.0.desc']).toContain('hereditary baron');
    expect(result.medievalText['military_barony_victory:options.0.desc']).toContain('Standing with the count.');
    expect(result.medievalText['military_barony_victory:options.1.desc']).toContain('remain gentry.');
    expect(result.medievalText['military_barony_victory:options.1.effects.log']).toBe('Refused a battlefield barony for the victor’s purse.');
    expect(result.medievalText['field_battle_won_steel:text']).toContain('the levy wavered');
    expect(result.medievalText['field_battle_lost_steel:text']).toMatch(/^The levy broke first at .+, as levy will\./);

    expect(result.lateText['war_peace_demand:title']).toBe('The patron demands peace');
    expect(result.lateText['war_enforcement_defense:title']).toBe('The Patron Enforces the Peace');
    expect(result.lateText['war_enforcement_defense:text']).toContain('The patron marches on');
    expect(result.lateText['war_muster:options.1.desc']).toContain('greater muster');
    expect(result.lateText['war_defense_muster:options.1.effects.log']).toBe('Called a great muster to the defense.');
    expect(result.lateText['war_council:options.0.desc']).toContain('in one civitas.');
    expect(result.lateText['prison_ransom:options.1.effects.log']).toBe('Ceded a civitas as ransom.');
    expect(result.lateText['liege_war_ends:options.0.effects.log']).toBe('Came home from the patron’s war.');
    expect(result.lateText['military_barony_victory:text']).toContain('The civitas fort stays');
    expect(result.lateText['military_barony_victory:options.0.desc']).toContain('hereditary decurion');
    expect(result.lateText['field_battle_won_steel:text']).toContain('the muster wavered');
    expect(result.lateText['field_battle_lost_steel:text']).toMatch(/^The muster broke first at .+, as muster will\./);
  });
