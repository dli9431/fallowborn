/* Fallowborn — UI: shared helpers, screens, toasts, modal engine, boot wiring */
/* Split from the former ui.js — shared infrastructure. Load order:
   ui_misc.js → ui_panels.js → ui_topbar.js → ui_modals.js. Cross-file
   internals travel on UI._shared (SH); see docs/designs/ui-standard.md. */
/* Contents: name/format helpers · standing text · large-list surfaces ·
   interaction cards · mobile back navigation · screens · toasts (tap one to
   dismiss it) · map politics hookup · generic modal engine · boot-time wiring */
window.FB = window.FB || {};

(function () {
  'use strict';

  const UI = {};
  FB.ui = UI;

  UI.deedInteractionBusy = function () {
    for (const id of ['genmodal', 'eventmodal']) {
      const modal = document.getElementById(id);
      if (modal && !modal.classList.contains('hidden')) return true;
    }
    return !!((UI.eventsBusy && UI.eventsBusy()) ||
      (UI.travelPickerOpen && UI.travelPickerOpen()) ||
      (UI.raidPickerOpen && UI.raidPickerOpen()));
  };
  /* Cross-file internals of the split UI. Each later file binds what it
     needs at load; mutable shared view state lives here as properties. */
  const SH = UI._shared = {};
  let panelMarkup = Object.create(null);

  function resetPanelMarkup() {
    panelMarkup = Object.create(null);
  }
  function replacePanelMarkup(key, box, html) {
    const previous = panelMarkup[key];
    if (previous && previous.state === FB.state &&
        previous.locale === FB.locale && previous.html === html) return false;
    panelMarkup[key] = { state:FB.state, locale:FB.locale, html:html };
    box.innerHTML = html;
    return true;
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return FB.esc(s); }
  /* Rich card details use an explicit ? disclosure on touch and tablet-width
     or short layouts; roomier desktop pointers get the hover/focus side
     tooltip instead — one affordance per layout, never both (the CSS gate on
     .settcard-info mirrors this switch). */
  function eventChoiceUsesDisclosure() {
    return FB.isTouch || (typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 1100px), (max-height: 520px)').matches);
  }
  function dt(s, kind, id, def, path, ctx) {
    return FB.dataText(s, s.player.charId, kind, id, def, path, ctx || {});
  }
  function actionLabel(s, id, action) {
    return action && typeof action.uiLabel === 'function'
      ? action.uiLabel(s)
      : dt(s, 'action', id, action, 'label');
  }
  function cultureName(s, id) {
    const def = FB.cultureOf(id, s);
    return dt(s, 'culture', id, def, 'name');
  }
  function religionName(s, id) {
    return FB.faithDataText(s, s && s.player ? s.player.charId : null,
      id, 'name', {});
  }
  function positionName(s, id) {
    const def = FBDATA.positions && FBDATA.positions[id];
    return def ? dt(s, 'position', id, def, 'name') : id;
  }
  function positionDesc(s, id) {
    const def = FBDATA.positions && FBDATA.positions[id];
    return def ? dt(s, 'position', id, def, 'desc') : '';
  }
  function techRequirementIds(requirement) {
    if (!requirement) return [];
    return Array.isArray(requirement) ? requirement.slice() : [requirement];
  }
  function firstMissingTech(s, requirement) {
    const ids = techRequirementIds(requirement);
    for (const id of ids) if (!FB.hasTech(s, id)) return id;
    return ids[0] || null;
  }
  function technologyName(s, id) {
    const def = FBDATA.tech && FBDATA.tech[id];
    return def ? dt(s, 'tech', id, def, 'name') : id;
  }
  function techRequirementText(s, requirement) {
    const ids = techRequirementIds(requirement);
    const names = ids.map(function (id) { return technologyName(s, id); });
    if (!names.length) return '';
    if (names.length === 1) {
      return FB.T('Requires {technology}.', { technology:names[0] });
    }
    return FB.T('Requires every listed technology: {technologies}.', {
      technologies:names.join(', ')
    });
  }
  function automationAccess(s) {
    const player = s && s.player;
    const landed = !!(player && FB.station.isLanded(player, s));
    const activeHost = !!(s && FB.playerHost && FB.playerHost(s));
    const greatHost = !!(s && FB.playerGreatHolyWarHostActive &&
      FB.playerGreatHolyWarHostActive(s));
    const technology = !!(landed && (FB.techUiRelevant
      ? FB.techUiRelevant(s) : landed));
    return {
      hosts:!!(player && (landed || player.war || activeHost || greatHost)),
      build:landed,
      technology:technology,
      research:technology && FB.isPlayerSovereign(s)
    };
  }
  function settlementChangeName(change) {
    const changes = {
      head_town:FB.T('the first village becomes a town'),
      founding_capacity:FB.T('capacity for another settlement is unlocked'),
      second_town:FB.T('the second settlement becomes a town'),
      head_city:FB.T('the first settlement becomes a city')
    };
    return changes[change] || change;
  }
  function settlementDevelopmentText(s, pid) {
    const status = FB.settlementDevelopment(s, pid);
    if (!status) return '';
    if (status.next === null) {
      return FB.T(
        'Started at development {start}. Development cannot unlock more sites or town upgrades here.', {
          start:status.bookmark,
          development:status.development
        });
    }
    return FB.T('Started at development {start}. Next at {threshold}: {change}.', {
      start:status.bookmark,
      threshold:status.next,
      change:settlementChangeName(status.change)
    });
  }
  function bookmarkDevelopmentText(s, pid) {
    const status = FB.settlementDevelopment(s, pid);
    if (!status) return '';
    if (status.development === status.bookmark) {
      return FB.T('The county stood at development {development} when the chronicle began, and stands there still.', {
        development:status.bookmark
      });
    }
    return status.development > status.bookmark
      ? FB.T('The county stood at development {start} when the chronicle began; it has flourished since, reaching {development}.', {
        start:status.bookmark,
        development:status.development
      })
      : FB.T('The county stood at development {start} when the chronicle began; hard times have since brought it to {development}.', {
        start:status.bookmark,
        development:status.development
      });
  }
  function childIdentityPreviewText(s, familyParent, spouse, playableLine) {
    const preview = FB.childIdentityPreview(s, familyParent, spouse, playableLine);
    const cultureSource = s.chars[preview.cultureParentId];
    const religionSource = s.chars[preview.religionParentId];
    const dynastySource = s.chars[preview.dynastyParentId];
    return FB.T(
      'Child identity preview — culture: {culture} from {cultureParent}; faith: {faith} from {faithParent}; house: {dynasty} from {dynastyParent}.', {
        culture:cultureName(s, preview.culture),
        cultureParent:cultureSource ? cultureSource.name : FB.T('the family line'),
        faith:religionName(s, preview.religion),
        faithParent:religionSource ? religionSource.name : FB.T('the family line'),
        dynasty:preview.dynasty || FB.T('no house'),
        dynastyParent:dynastySource ? dynastySource.name : FB.T('no parent’s house')
      });
  }
  function heirEligibilityText(s, row) {
    if (!row) return '';
    if (row.eligible) {
      const female = row.character && row.character.sex === 'f';
      const eligible = {
        child:female
          ? FB.T('Eligible: living daughter of the current head.')
          : FB.T('Eligible: living son of the current head.'),
        grandchildren:female ? FB.T('Eligible: living granddaughter of the family.')
          : FB.T('Eligible: living grandson of the family.'),
        parents:female ? FB.T('Eligible: living mother of the current head.')
          : FB.T('Eligible: living father of the current head.'),
        siblings:female ? FB.T('Eligible: living sister of the current head.')
          : FB.T('Eligible: living brother of the current head.'),
        grandparents:female ? FB.T('Eligible: living grandmother of the family.')
          : FB.T('Eligible: living grandfather of the family.'),
        nieces_nephews:female ? FB.T('Eligible: living niece of the family.')
          : FB.T('Eligible: living nephew of the family.'),
        uncles_aunts:female ? FB.T('Eligible: living aunt of the family.')
          : FB.T('Eligible: living uncle of the family.'),
        cousins:FB.T('Eligible: living cousin of the family.'),
        extended_family:FB.T('Eligible: living member of the wider family tree.')
      };
      return eligible[row.code] || FB.T('Eligible under the current house succession order.');
    }
    const blocked = {
      dead:FB.T('Not eligible: this relative has died.'),
      retired:FB.T('Not eligible: a retired former head cannot take the house back.'),
      spouse:FB.T('Not eligible: marriage joins the household but does not make a spouse a blood successor.')
    };
    return blocked[row.code] || FB.T('Not eligible under the current house succession order.');
  }
  function signedPercent(value) {
    return FB.signedNumber(Math.round((Number(value) || 0) * 100));
  }
  function signedEffectNumber(value) {
    return FB.signedNumber(Math.round((Number(value) || 0) * 10) / 10);
  }
  function modifierEffectText(s, id, scale, partsOnly, record, pid) {
    const def = FBDATA.modifiers && FBDATA.modifiers[id];
    if (!def) return partsOnly ? [] : '';
    scale = scale === undefined ? 1 : Math.max(0, Number(scale) || 0);
    const fx = FB.modifierEffects ? FB.modifierEffects(s, id, record, pid) : def.fx || {}, parts = [];
    if (fx.tax) parts.push(FB.T('{amount}% county tax', {
      amount:signedPercent(fx.tax * scale)
    }));
    if (fx.levy) parts.push(FB.T('{amount}% county levy', {
      amount:signedPercent(fx.levy * scale)
    }));
    if (fx.buildingCost) parts.push(FB.T('{amount}% construction cost', {
      amount:signedPercent(fx.buildingCost * scale)
    }));
    if (fx.commonVoice) parts.push(FB.T('{amount} Popular support', {
      amount:signedEffectNumber(fx.commonVoice * scale)
    }));
    if (fx.famine) parts.push(FB.T('{amount}% famine harm', {
      amount:signedPercent(fx.famine * scale)
    }));
    if (fx.unrest) parts.push(FB.T('{amount}% unrest harm', {
      amount:signedPercent(fx.unrest * scale)
    }));
    if (fx.marketFlow) parts.push(FB.T('{amount}% trade through local markets', {
      amount:signedPercent(fx.marketFlow * scale)
    }));
    if (fx.supplyUse) parts.push(FB.T('{amount}% campaign supply use', {
      amount:signedPercent(fx.supplyUse * scale)
    }));
    if (fx.contribution) parts.push(FB.T('{amount}% campaign contribution', {
      amount:signedPercent(fx.contribution * scale)
    }));
    if (fx.withdrawalPenalty) parts.push(FB.T('{amount}% withdrawal penalties', {
      amount:signedPercent(fx.withdrawalPenalty * scale)
    }));
    if (fx.marchSpeed) parts.push(FB.T('{amount}% march speed', {
      amount:signedPercent(fx.marchSpeed * scale)
    }));
    if (fx.battleOdds) parts.push(FB.T('{amount}% battle power', {
      amount:signedPercent(fx.battleOdds * scale)
    }));
    if (fx.desertion) parts.push(FB.T('{amount}% desertion per season', {
      amount:Math.round(fx.desertion * scale * 100)
    }));
    return partsOnly ? parts : parts.join(' · ');
  }
  function countyProjectPolicyEffectText(s, policyId, options) {
    options = options || {};
    const policy = FBDATA.countyCommunityPolicies &&
      FBDATA.countyCommunityPolicies[policyId];
    if (!policy || !policy.modifier) {
      return FB.T('No immediate Popular support or unrest change.');
    }
    const modifier = FBDATA.modifiers && FBDATA.modifiers[policy.modifier];
    const mechanics = FBDATA.balance &&
      FBDATA.balance.countyCommunityProjectPolicies &&
      FBDATA.balance.countyCommunityProjectPolicies[policyId];
    const effectScale = options.effectScale === undefined
      ? 1 : Math.max(0, Number(options.effectScale) || 0);
    const migrationScale = options.migrationScale === undefined
      ? effectScale : Math.max(0, Number(options.migrationScale) || 0);
    const migration = (mechanics && Number(mechanics.migration) || 0) *
      migrationScale;
    let text = modifierEffectText(s, policy.modifier, effectScale);
    if (options.local) {
      text = FB.T('This settlement is {percent}% of the county; while enforced its county-wide share is: {effects}', {
        percent:Math.round(effectScale * 100), effects:text
      });
    } else if (modifier && modifier.days) {
      text = FB.T('{effects} for {days} days, renewed by annual enforcement', {
        effects:text, days:modifier.days
      });
    }
    return text + (migration ? ' · ' + FB.T(
      '{amount} migration pressure while enforced', {
        amount:signedEffectNumber(migration)
      }) : '');
  }
  function modifierDurationText(s, record, scope) {
    const days = FB.modifierRemainingDays
      ? FB.modifierRemainingDays(s, record) : null;
    if (days !== null) return FB.T('{days} days remaining', { days:days });
    return scope === 'campaign'
      ? FB.T('Until the campaign ends') : FB.T('No fixed end');
  }
  function modifierSourceText(s, record, scope) {
    const sourceId = record && record.sourceEventId;
    const ev = sourceId && FB.eventById ? FB.eventById(sourceId) : null;
    if (ev) {
      return FB.T('Event: {event}', {
        event:FB.eventText(s, s.player.charId, ev, 'title', {})
      });
    }
    if (scope === 'campaign') return FB.T('Current campaign vow');
    return FB.T('Direct system grant or an older save');
  }
  function eventModifierEffectPreview(s, fx, ctx) {
    if (!fx) return '';
    const parts = [];
    function specOf(raw) {
      return typeof raw === 'string' ? { id:raw } : raw;
    }
    if (fx.addModifier) {
      const spec = specOf(fx.addModifier);
      const def = spec && FBDATA.modifiers && FBDATA.modifiers[spec.id];
      if (def) {
        const name = dt(s, 'modifier', spec.id, def, 'name');
        const effect = modifierEffectText(s, spec.id);
        const upkeep = def.upkeep && def.upkeep.gold
          ? assetSeasonalMoneyCost(def.upkeep.gold) : FB.T('no seasonal upkeep');
        const duration = def.days === undefined
          ? (def.scope === 'campaign'
            ? FB.T('until the campaign ends') : FB.T('with no fixed end'))
          : FB.T('for {days} days', { days:def.days });
        if (def.scope === 'county') {
          const pid = spec.pid || (ctx && ctx.locationId) ||
            s.player.provinceId;
          const province = FB.world.byId[pid];
          parts.push(FB.T(
            'Adds or refreshes {modifier} in {province} {duration}: {effects}; {upkeep}. It stays with the county after transfer.', {
              modifier:name,
              province:province ? province.name : pid,
              duration:duration,
              effects:effect || FB.T('no mechanical effect'),
              upkeep:upkeep
            }));
        } else {
          parts.push(FB.T(
            'Adds or refreshes {modifier} {duration}: {effects}; {upkeep}. It applies only to this holy war.', {
              modifier:name,
              duration:duration,
              effects:effect || FB.T('no mechanical effect'),
              upkeep:upkeep
            }));
        }
      }
    }
    if (fx.removeModifier) {
      const spec = specOf(fx.removeModifier);
      const def = spec && FBDATA.modifiers && FBDATA.modifiers[spec.id];
      if (def) {
        const name = dt(s, 'modifier', spec.id, def, 'name');
        if (def.scope === 'county') {
          const pid = spec.pid || (ctx && ctx.locationId) ||
            s.player.provinceId;
          const province = FB.world.byId[pid];
          parts.push(FB.T(
            'Ends {modifier} in {province}; its effects and upkeep stop.', {
              modifier:name,
              province:province ? province.name : pid
            }));
        } else {
          parts.push(FB.T(
            'Ends {modifier} for this holy war.', {
              modifier:name
            }));
        }
      }
    }
    return parts.join(' ');
  }
  function eventModifierPreview(s, option, ctx) {
    const parts = [];
    const direct = eventModifierEffectPreview(s, option.effects, ctx);
    const success = eventModifierEffectPreview(
      s, option.success && option.success.effects, ctx);
    const failure = eventModifierEffectPreview(
      s, option.failure && option.failure.effects, ctx);
    if (direct) parts.push(direct);
    if (success) parts.push(FB.T('On success: {result}', { result:success }));
    if (failure) parts.push(FB.T('On failure: {result}', { result:failure }));
    return parts.join(' ');
  }
  function modifierChips(s, records, scope, pid) {
    let h = '';
    for (const record of records) {
      const def = FBDATA.modifiers && FBDATA.modifiers[record.id];
      if (!def) continue;
      const name = dt(s, 'modifier', record.id, def, 'name');
      const duration = modifierDurationText(s, record, scope);
      const label = FB.T('{modifier} — {duration}', {
        modifier:name, duration:duration
      });
      h += '<button type="button" class="traitchip modifierchip" data-modifier="' +
        esc(record.id) + '" data-modifier-scope="' + esc(scope) + '"' +
        (pid ? ' data-modifier-pid="' + esc(pid) + '"' : '') +
        ' aria-label="' + esc(label) + '">' + def.icon + ' ' + esc(name) +
        ' <span class="modifier-duration">· ' + esc(duration) + '</span></button>';
    }
    return h;
  }
  function modifierRecord(s, id, scope, pid) {
    const records = scope === 'county'
      ? (FB.countyModifierRecords ? FB.countyModifierRecords(s, pid) : [])
      : (FB.campaignModifierRecords ? FB.campaignModifierRecords(s) : []);
    for (const record of records) if (record.id === id) return record;
    return null;
  }
  function householdStandardName(s, id) {
    const def = FBDATA.householdStandards && FBDATA.householdStandards[id];
    return def ? dt(s, 'householdStandard', id, def, 'name') : id;
  }
  function householdStandardLevelName(s, id, level) {
    const def = FBDATA.householdStandards && FBDATA.householdStandards[id];
    return def && level && def.levels && def.levels[level - 1]
      ? dt(s, 'householdStandard', id, def, 'levels.' + (level - 1) + '.name')
      : FB.T('Baseline');
  }
  function householdStandardLevelDesc(s, id, level) {
    const def = FBDATA.householdStandards && FBDATA.householdStandards[id];
    return def && level && def.levels && def.levels[level - 1]
      ? dt(s, 'householdStandard', id, def, 'levels.' + (level - 1) + '.desc')
      : FB.T('No maintained improvement.');
  }
  function householdStandardsSummaryParts(s) {
    const parts = [];
    for (const id of FB.householdStandardIds()) {
      const level = FB.householdStandardLevel(s, id);
      const def = FBDATA.householdStandards[id];
      if (!level || !def || !FB.householdStandardActive(s, id)) continue;
      parts.push(FB.T('{icon} level {level}', {
        icon:def.icon || '🏠', level:level
      }));
    }
    return parts;
  }
  function householdStandardsSummary(s) {
    return householdStandardsSummaryParts(s).join(' · ');
  }
  function positionEffectText(id) {
    const def = FBDATA.positions && FBDATA.positions[id];
    const fx = (def && def.fx) || {};
    const effects = [];
    if (fx.gold) effects.push(FB.T('{money:amount}/season', { amount:fx.gold }));
    if (fx.enterprise) effects.push(FB.T('+{percent}% enterprise profit', {
      percent:Math.round(fx.enterprise * 100)
    }));
    if (fx.retinue) effects.push(FB.T('+{men} men-at-arms', { men:fx.retinue }));
    if (fx.tax) effects.push(FB.T('+{percent}% personal tax', {
      percent:Math.round(fx.tax * 100)
    }));
    return effects.join(' · ');
  }
  function techLevelsText(s, realmId) {
    const record = FB.realmTechRecord(s, realmId);
    return FB.T('{completed} completed · {exposed} exposed', {
      completed:record.completed.length,
      exposed:record.exposed.filter(function (id) {
        return record.completed.indexOf(id) < 0;
      }).length
    });
  }
  function techDevelopmentScore(s, realmId) {
    const completed = FB.realmTechRecord(s, FB.techRealmId(s, realmId)).completed;
    let known = 0, total = 0;
    for (const id in (FBDATA.tech || {})) {
      if (!Object.prototype.hasOwnProperty.call(FBDATA.tech, id)) continue;
      total++;
      if (completed.indexOf(id) >= 0) known++;
    }
    return total ? Math.round(FB.clamp(known / total, 0, 1) * 10) : 0;
  }
  function researchNumber(value) {
    return Math.round((Number(value) || 0) * 10) / 10;
  }
  function techEstimatedSeasons(s, rid, record, item, cost) {
    if (item.completed || (!item.active && !item.available)) return null;
    const slots = FB.techSlotCount(s, rid);
    const sharing = item.active
      ? Math.max(1, record.active.length)
      : Math.max(1, Math.min(slots, record.active.length + 1));
    const rate = FB.techResearchRate(s, rid);
    if (rate <= 0) return null;
    const remaining = Math.max(0, cost.total - (record.progress[item.id] || 0));
    const mayUseReserve = item.active || record.active.length < slots;
    const firstShare = (rate + (mayUseReserve ? record.reserve : 0)) / sharing;
    if (remaining <= firstShare + 0.0001) return 1;
    return 1 + Math.ceil((remaining - firstShare) / (rate / sharing));
  }
  function techCostEstimateText(s, cost, seasons) {
    return FB.renderMessage(FB.msg('fx.ui.tech_cost_estimate', {
      forms: {
        select:'plural', param:'seasons', cases:{
          one:'{cost} research · about {seasons} season',
          other:'{cost} research · about {seasons} seasons'
        }
      }
    }, { cost:researchNumber(cost), seasons:seasons }), {
      state:s, viewer:s.player.charId
    });
  }
  function councilSeatName(id) {
    return FB.councilSeatName ? FB.councilSeatName(FB.state, id) : id;
  }
  function councilSeatDesc(id) {
    return FB.councilSeatDescription
      ? FB.councilSeatDescription(FB.state, id) : '';
  }
  function councilSeatIcon(id) {
    return FB.councilSeatIcon ? FB.councilSeatIcon(FB.state, id) : '🏛';
  }
  const TERRAIN_NAMES = {
    farmland: 'farmland', forest: 'forest', hills: 'hills', mountains: 'mountains',
    desert: 'desert', steppe: 'steppe', marsh: 'marsh', tundra: 'tundra'
  };
  function terrainName(id) {
    const source = TERRAIN_NAMES[id] || id;
    return FB.renderKey('terrain.' + id + '.default', { text: source }, {});
  }
  FB.terrainName = terrainName;
  /* Village, town and city keep their long-standing catalogue keys. Any other
     kind is named by its own data row, and a kind without one is a village. */
  const SETTLEMENT_NAMES = { village:'Village', town:'Town', city:'City' };
  function settlementKindName(id) {
    const own = !Object.prototype.hasOwnProperty.call(SETTLEMENT_NAMES, id) &&
      FB.settlementKinds.name(FB.state, id);
    if (own) return own;
    const source = id === 'city' || id === 'town' ? id : 'village';
    return FB.renderKey('settlement.' + source + '.default', { text:SETTLEMENT_NAMES[source] }, {});
  }
  function settlementKindIcon(id) { return FB.settlementKinds.icon(id); }
  function rarityName(id) {
    const source = id === 'legendary' ? 'legendary' :
      (id === 'famed' ? 'famed' : (id === 'fine' ? 'fine' : 'common'));
    return FB.renderKey('rarity.' + source + '.default', { text: source }, {});
  }
  const ROLE_NAMES = {
    lord: 'Lord', steward: 'Lord’s steward', priest: 'Priest', friend: 'Friend', rival: 'Rival',
    notable: 'Notable', suitor: 'Suitor', match: 'Match', kinspouse: 'Kin by marriage',
    spouse: 'Spouse', tutor: 'Tutor', parent: 'Parent', sibling: 'Sibling'
  };
  function roleName(role) {
    return FB.T(ROLE_NAMES[role] || role);
  }
  function rivalryHeatName(heat) {
    if (heat >= 70) return FB.T('blood feud');
    if (heat >= 40) return FB.T('open feud');
    if (heat >= 20) return FB.T('simmering');
    return FB.T('cooling');
  }
  function epithetText(s, c) {
    if (c.epithetMsg) {
      return FB.renderMessage(c.epithetMsg, {
        state: s, viewer: s.player.charId
      });
    }
    return c.epithet ? FB.L(c.epithet) : '';
  }
  function countyCountText(s, count) {
    return FB.renderMessage(FB.msg('fx.ui.counties', {
      forms: {
        select: 'plural', param: 'count', cases: {
          one: '{count} county',
          other: '{count} counties'
        }
      }
    }, { count: Math.round(Number(count) || 0) }), { state: s, viewer: s.player.charId });
  }
  /* "{have} of {total} counties" fragments: the noun agrees with the whole
     through a complete-phrase plural selector, never a spliced suffix
     (docs/designs/i18n.md) */
  function ofCountiesText(s, have, total) {
    return FB.renderMessage(FB.msg('fx.ui.of_total_counties', {
      forms: {
        select: 'plural', param: 'total', cases: {
          one: '{have} of {total} county',
          other: '{have} of {total} counties'
        }
      }
    }, { have: have, total: total }), { state: s, viewer: s.player.charId });
  }
  function plotCountText(s, count) {
    return FB.renderMessage(FB.msg('fx.ui.plots', {
      forms: {
        select: 'plural', param: 'count', cases: {
          one: '{count} plot',
          other: '{count} plots'
        }
      }
    }, { count: Math.round(Number(count) || 0) }), { state: s, viewer: s.player.charId });
  }
  function rulerCountText(s, count) {
    return FB.renderMessage(FB.msg('fx.ui.rulers', {
      forms: {
        select: 'plural', param: 'count', cases: {
          one: '{count} ruler',
          other: '{count} rulers'
        }
      }
    }, { count: Math.round(Number(count) || 0) }), { state: s, viewer: s.player.charId });
  }
  function yearCountText(s, count) {
    return FB.renderMessage(FB.msg('fx.ui.years', {
      forms: {
        select: 'plural', param: 'count', cases: {
          one: '{count} year',
          other: '{count} years'
        }
      }
    }, { count: Number(count) || 0 }), { state: s, viewer: s.player.charId });
  }
  /* A house named after a place reads "House of London" on its own; any
     other house name stands as it is. */
  function houseTitle(dyn) {
    const place = FB.housePlace(dyn);
    return place ? FB.T('House of {place}', { place:place }) : dyn || '';
  }
  function chronicleTitle(dyn) {
    const place = FB.housePlace(dyn);
    return place ? FB.T('Chronicle of the House of {place}', { place:place })
      : FB.T('Chronicle of {dynasty}', { dynasty:dyn || FB.T('your line') });
  }
  function dayCountText(s, count) {
    return FB.renderMessage(FB.msg('fx.ui.days', {
      forms: {
        select: 'plural', param: 'count', cases: {
          one: '{count} day',
          other: '{count} days'
        }
      }
    }, { count: Math.round(Number(count) || 0) }), { state: s, viewer: s.player.charId });
  }
  function menText(s, count) {
    const rounded = Math.round(Number(count) || 0);
    return FB.renderMessage(FB.msg('fx.ui.men', {
      forms: {
        select: 'plural', param: 'count', cases: {
          one: '{count} man',
          other: '{count} men'
        }
      }
    }, { count: rounded }), { state: s, viewer: s.player.charId });
  }
  /* The men a realm can field: a following on the move holds no land to raise
     them from, so its hosts in the field are counted. */
  function realmFieldMen(s, rid) {
    return FB.mobile && FB.mobile.realmRole(s, rid) ? FB.mobile.fieldMen(s, rid) : FB.aiBaseHost(s, rid);
  }
  function realmHostText(s, rid) {
    if (FB.mobile && FB.mobile.realmRole(s, rid)) return '~' + menText(s, realmFieldMen(s, rid));
    const strength = FB.realmHostAvailability
      ? FB.realmHostAvailability(s, rid)
      : { current:rid === 'player' ? FB.playerLevy(s) : FB.aiBaseHost(s, rid),
          maximum:rid === 'player' ? FB.playerLevy(s) : FB.aiBaseHost(s, rid) };
    return strength.current < strength.maximum
      ? '~' + strength.current + '/' + menText(s, strength.maximum)
      : '~' + menText(s, strength.maximum);
  }
  function signedNumber(value) {
    return FB.signedNumber(Math.round(Number(value) || 0));
  }
  function standingValue(value) {
    return signedNumber(FB.clamp(Math.round(Number(value) || 0), -100, 100));
  }
  function standingBand(value) {
    value = FB.clamp(Number(value) || 0, -100, 100);
    if (value >= 60) return FB.T('Warm');
    if (value >= 20) return FB.T('Favorable');
    if (value <= -60) return FB.T('Hostile');
    if (value <= -20) return FB.T('Guarded');
    return FB.T('Neutral');
  }
  function standingClass(value) {
    return FB.opClass(value);
  }
  function standingText(value) {
    return FB.T('{value} ({band})', {
      value:standingValue(value),
      band:standingBand(value)
    });
  }
  function standingSpan(value) {
    return '<span class="' + standingClass(value) + '">' +
      esc(standingText(value)) + '</span>';
  }
  function standingEffectRow(label, amount) {
    const effectClass = amount > 0 ? 'op-good' :
      amount < 0 ? 'op-bad' : 'op-mid';
    return '<div class="bd-row"><span>' + esc(label) +
      '</span><span class="bd-amt ' + effectClass + '">' +
      esc(standingValue(amount)) + '</span></div>';
  }
  function realmStandingContext(s, rid) {
    const upward = s.player.liege
      ? FB.liegeChain(s, s.player.liege) : [];
    if (upward.indexOf(rid) >= 0) {
      return FB.T(
        'Standing with your {term:liege} affects petitions, grants, service, and your voice in the Estates.');
    }
    if (FB.playerVassals && FB.playerVassals(s).indexOf(rid) >= 0) {
      return FB.T(
        'Standing with this {term:vassal} affects council service, taxation, exceptional levies, and resistance to revocation.');
    }
    const realm = s.realms[rid];
    return realm && !realm.liege
      ? FB.T(
        'Standing with this ruler affects envoys, pacts, aid, hostility, and the chance of war.')
      : FB.T(
        'Standing with this ruler affects gifts, personal dealings, and political hostility.');
  }
  function characterStandingContext(s, c) {
    const rid = FB.realmIdForRulerCharacter &&
      FB.realmIdForRulerCharacter(s, c);
    if (rid) return realmStandingContext(s, rid);
    if (s.player.courtingId === c.id) {
      return FB.T(
        'Standing with this person affects whether a marriage proposal succeeds.');
    }
    if (SH.interactionRetainerRecord(s, c.id)) {
      return FB.T(
        'Standing with this retainer affects loyalty and whether household service continues.');
    }
    if (s.roles.rival === c.id ||
        (s.player.rivalContacts && s.player.rivalContacts[c.id])) {
      return FB.T(
        'Standing with this person affects rivalry, reconciliation, and the chance of peace.');
    }
    return FB.T(
      'Standing with this person affects friendship, courtship, marriage, and household service.');
  }
  FB.standingValueText = standingValue;
  FB.standingBandText = standingBand;
  FB.standingClassName = standingClass;
  FB.standingPresentationText = standingText;
  FB.standingEffectRow = standingEffectRow;
  function socialAttentionSummary(s) {
    const target = FB.socialAttentionTarget(s);
    const capacity = FB.socialAttentionCapacity();
    const rate = FB.socialAttentionDailyOpinion();
    const threshold = FB.socialAttentionStandingThreshold
      ? FB.socialAttentionStandingThreshold(s, target)
      : FB.relationshipOpinionThreshold();
    if (!target) {
      return FB.T('🤝 Personal attention 0/{capacity} · no assignment · +{rate} Standing/day when assigned', {
        capacity:capacity, rate:rate
      });
    }
    const days = FB.socialAttentionDaysToThreshold(s, target);
    const progress = days === null
      ? FB.T('not advancing toward +{threshold}', { threshold:threshold })
      : (days
        ? FB.T('{days} days to +{threshold}', { days:days, threshold:threshold })
        : FB.T('ready at +{threshold}', { threshold:threshold }));
    const params = {
      capacity:capacity,
      name:FB.fullName(target),
      standing:standingValue(FB.standingOf(s, {
        kind:'character', id:target.id
      })),
      rate:rate,
      progress:progress
    };
    const presence = FB.socialAttentionPresence(s, target);
    if (presence.status === 'on-road') {
      return FB.T('🤝 Personal attention 1/{capacity} · {name} · Standing {standing} · +{rate}/day · {progress} · paused while on the road', params);
    }
    if (presence.status === 'remote') {
      const residence = presence.residenceId && FB.world.byId[presence.residenceId];
      params.province = residence ? residence.name : FB.T('another county');
      return FB.T('🤝 Personal attention 1/{capacity} · {name} · Standing {standing} · +{rate}/day · {progress} · paused—target is in {province}', params);
    }
    return FB.T('🤝 Personal attention 1/{capacity} · {name} · Standing {standing} · +{rate}/day · {progress}', params);
  }
  function allianceSourceText(source) {
    if (source === 'royal_marriage') return FB.T('royal marriage');
    if (source === 'envoy') return FB.T('envoy compact');
    return FB.T('dynastic compact');
  }
  function allianceText(s, rid, readOnly) {
    const a = FB.allianceSnapshot
      ? FB.allianceSnapshot(s, rid) : FB.allianceOf(s, rid);
    if (!a) return FB.T('None');
    const partner = a.a === rid ? a.b : a.a;
    const r = s.realms[partner];
    if (readOnly) {
      return FB.T('{realm} · {source} · until either ruler changes', {
        realm:r ? r.name : partner,
        source:allianceSourceText(a.source)
      });
    }
    const support = FB.alliedReinforcement(s, rid);
    return FB.T('{realm} · {source} · until either ruler changes · defensive support ~{men}', {
      realm: r ? r.name : partner,
      source: allianceSourceText(a.source),
      men: menText(s, support.men)
    });
  }
  function foreignPolicyStanceText(s, rid) {
    const stance = FB.foreignPolicyStance(s, rid);
    const text = stance > 0 ? FB.T('Improve relations')
      : (stance < 0 ? FB.T('Provoke') : FB.T('Neutral'));
    if (stance && FB.ordinaryWarBetween(s, 'player', rid)) {
      return FB.T('{stance} — suspended during war', { stance: text });
    }
    return text;
  }
  FB.warOpponentNames = function (s, rid) {
    const ids = FB.warOpponents ? FB.warOpponents(s, rid) : [];
    return ids.map(function (id) {
      const realm = s.realms[id];
      return realm ? realm.name : id;
    }).join(', ');
  };
  function warStatusRealmId(s, rid) {
    return rid;
  }
  FB.warStatusText = function (s, rid) {
    const realmId = warStatusRealmId(s, rid);
    const realm = realmId && s.realms[realmId];
    const name = realm ? realm.name : realmId || FB.T('This realm');
    const opponents = FB.warOpponentNames(s, rid);
    return opponents
      ? FB.T('{realm} is at war with {opponents}.', {
        realm:name, opponents:opponents
      })
      : FB.T('{realm} is at war.', { realm:name });
  };
  FB.warStatusLinkHtml = function (s, rid) {
    const realmId = warStatusRealmId(s, rid);
    const realm = realmId && s.realms[realmId];
    const opponents = FB.warOpponents ? FB.warOpponents(s, rid) : [];
    if (!realm) return esc(FB.warStatusText(s, rid));
    const tokens = [];
    function tokenFor(id) {
      const token = '[[war-realm-' + tokens.length + ']]';
      tokens.push({ id:id, token:token });
      return token;
    }
    const realmToken = tokenFor(realmId);
    const opponentTokens = opponents.map(tokenFor);
    const text = opponentTokens.length
      ? FB.T('{realm} is at war with {opponents}.', {
        realm:realmToken, opponents:opponentTokens.join(', ')
      })
      : FB.T('{realm} is at war.', {
        realm:realmToken
      });
    let html = esc(text);
    for (const entry of tokens) {
      const linkedRealm = s.realms[entry.id];
      if (!linkedRealm) continue;
      const link = '<button type="button" class="linklike war-realm-link" ' +
        'data-war-realm="' + esc(entry.id) + '" title="' +
        esc(FB.T('See the ruler of {realm}', { realm:linkedRealm.name })) +
        '">' + esc(linkedRealm.name) + '</button>';
      html = html.split(entry.token).join(link);
    }
    /* Link buttons are atomic inlines, so a line may break between a realm
       name and the punctuation after it. Keep the two together. */
    return html.replace(/(<button type="button" class="linklike war-realm-link"[^>]*>[^<]*<\/button>)([^\s<]+)/g,
      '<span class="war-realm-nowrap">$1$2</span>');
  };
  function foreignPolicyStatusText(s, rid) {
    const truce = FB.truceText && FB.truceText(s, 'player', rid);
    if (truce) return truce;
    if (FB.ordinaryWarBetween(s, 'player', rid)) {
      const realm = s.realms[rid];
      return FB.T('At war with {realm} — policy is suspended', {
        realm:realm ? realm.name : rid
      });
    }
    if (FB.areAllied(s, 'player', rid)) {
      return FB.T('Defensive allies - neither realm may attack the other');
    }
    if (s.pacts && s.pacts[rid] > s.turn) {
      const year = FB.dateAtTurn(s, s.pacts[rid]).year;
      return FB.isRealmAtWar(s, rid)
        ? FB.T('Peace pact until {year} AD · {war}', {
          year:year, war:FB.warStatusText(s, rid)
        })
        : FB.T('Peace pact until {year} AD', { year: year });
    }
    if (FB.isRealmAtWar(s, rid)) return FB.warStatusText(s, rid);
    return FB.T('No pact or war');
  }

  /* localization chokepoints: a labeled stat row and a panel header. Each wraps
     its (translatable) label through FB.T once, so every row/header is covered at
     a single site rather than per literal. The value is caller-controlled HTML;
     only the hyphen of a negative amount at its start becomes a minus sign. */
  function kv(label, value) {
    return '<div class="kv"><span>' + esc(FB.T(label)) + '</span><b>' + leadingMinus(value) + '</b></div>';
  }
  function leadingMinus(value) {
    return String(value).replace(/^-(?=\d)/, '−');
  }
  function panelh(title, id) {
    return '<div class="panelh"' +
      (id ? ' id="' + esc(id) + '" tabindex="-1"' : '') + '>' +
      esc(FB.T(title)) + '</div>';
  }

  /* Work and Network use one render-only grammar once their rosters become
     large. Nothing here is written to the save: filters, disclosure, focus and
     scroll are session UI state over live authoritative records. */
  const LARGE_LIST_THRESHOLD = 12;
  const LARGE_LIST_ROUTINE_BUDGET = 5;
  const largeListViews = {
    work:{
      search:'', filter:'all', sections:{}, scrollTop:0, focusKey:null,
      enterpriseGroup:'none', enterpriseSort:'attention'
    },
    network:{ search:'', filter:'all', sections:{}, scrollTop:0, focusKey:null },
    service:{ search:'', filter:'all', sections:{}, scrollTop:0, focusKey:null },
    abbeyCandidates:{ search:'', filter:'all', sections:{}, scrollTop:0, focusKey:null },
    abbeyResidents:{ search:'', filter:'all', sections:{}, scrollTop:0, focusKey:null },
    papalRulers:{ search:'', filter:'all', sections:{}, scrollTop:0, focusKey:null }
  };
  UI.largeListDefaults = {
    threshold:LARGE_LIST_THRESHOLD,
    routineBudget:LARGE_LIST_ROUTINE_BUDGET
  };

  function largeListSectionState(surface, sectionId) {
    const view = largeListViews[surface];
    if (!view.sections[sectionId]) {
      const defaultCollapsed = sectionId === 'filters'
        ? (FB.game && FB.game.uiPrefs && FB.game.uiPrefs.workFiltersCollapsed !== undefined
            ? !!FB.game.uiPrefs.workFiltersCollapsed
            : true)
        : false;
      view.sections[sectionId] = { collapsed:defaultCollapsed, showAll:false };
    }
    return view.sections[sectionId];
  }

  function largeListRowAttrs(options) {
    const opts = options || {};
    const states = opts.states || [opts.state || 'routine'];
    return ' data-large-list-row="true"' +
      ' data-list-state="' + esc(states.join(' ')) + '"' +
      ' data-list-attention="' + (opts.attention ? 'true' : 'false') + '"' +
      ' data-list-identity="' + esc(opts.identity || '') + '"' +
      (opts.focusKey ? ' data-list-focus-key="' + esc(opts.focusKey) + '"' : '');
  }

  function largeListSectionHtml(surface, section) {
    const rows = section.rows || [];
    let attention = 0;
    for (const row of rows) if (row.attention) attention++;
    const state = largeListSectionState(surface, section.id);
    const headingId = section.headingId ||
      surface + '-list-heading-' + section.id;
    const bodyId = surface + '-list-body-' + section.id;
    const detailsId = surface + '-list-details-' + section.id;
    const countText = FB.T('{count} total', { count:rows.length });
    const attentionText = FB.T('{count} need attention', { count:attention });
    const ariaLabel = FB.T('{section}: {action} section.', {
      section:section.title,
      action:state.collapsed ? FB.T('Expand') : FB.T('Collapse')
    });
    let h = (section.beforeHtml || '') + '<section class="large-list-section" data-list-section="' +
      esc(section.id) + '" data-list-title="' + esc(section.title) +
      '">' +
      '<div class="large-list-section-heading settcard">' +
      '<h4 id="' + headingId + '" tabindex="-1" ' +
      'data-list-focus-key="heading-' + esc(section.id) + '">' +
      '<button type="button" class="large-list-section-toggle" ' +
      'data-list-toggle="' + esc(section.id) + '" data-list-focus-key="toggle-' +
      esc(section.id) + '" aria-expanded="' + (!state.collapsed) +
      '" aria-controls="' + bodyId + '" aria-label="' + esc(ariaLabel) + '"' +
      ' aria-describedby="' + detailsId + '">' +
      '<span class="large-list-section-title">' +
      (section.hotkey && !FB.isTouch
        ? '<span class="keyhint large-list-section-keyhint">' +
          esc(String(section.hotkey)) + '</span>'
        : '') + esc(section.title) + '</span>' +
      '<span class="large-list-section-caret" aria-hidden="true">' +
      (state.collapsed ? '▸' : '▾') + '</span></button></h4>' +
      '<span class="settcard-actions large-list-section-actions">' +
      '<button type="button" class="btn small settcard-info" ' +
      'aria-expanded="false" aria-controls="' + detailsId + '" title="' +
      esc(FB.T('Details')) + '" aria-label="' + esc(FB.T('Details')) +
      '">?</button></span><div class="settcard-details ' +
      'large-list-section-details hidden" id="' + detailsId + '"><b>' +
      esc(section.title) + '</b><div>' + esc(countText) + '</div><div>' +
      esc(attentionText) + '</div></div></div>' +
      '<div class="large-list-section-body" id="' + bodyId + '"' +
      (state.collapsed ? ' hidden' : '') + ' aria-labelledby="' + headingId + '">';
    if (section.summary) {
      h += '<div class="large-list-section-summary">' + section.summary + '</div>';
    }
    h += (section.contentHtml || '') + '<div class="large-list-rows">';
    for (const row of rows) h += row.html;
    h += '</div>' +
      (section.footer
        ? '<div class="large-list-section-footer">' + section.footer + '</div>'
        : '') +
      '<div class="hint large-list-empty"' +
      (section.contentHtml ? ' data-list-content-only="true"' : '') +
      (rows.length || section.contentHtml ? ' hidden' : '') + '>' +
      esc(section.empty || FB.T('Nothing is recorded in this section.')) +
      '</div><div class="hint large-list-no-results" hidden>' +
      esc(FB.T('No entries match the current search and filter.')) +
      '</div><button type="button" class="btn large-list-show-all" hidden ' +
      'data-list-show-all="' + esc(section.id) +
      '" data-list-focus-key="show-all-' + esc(section.id) + '">' +
      esc(FB.T('Show all {count}', { count:rows.length })) +
      '</button></div></section>';
    return h;
  }

  function largeListSurfaceHtml(surface, sections, filters, options) {
    let total = 0;
    for (const section of sections) total += (section.rows || []).length;
    const view = largeListViews[surface];
    if (view.stateRef !== FB.state) {
      view.stateRef = FB.state;
      view.search = '';
      view.filter = 'all';
      view.sections = {};
      view.scrollTop = 0;
      view.focusKey = null;
      if (surface === 'work') {
        view.enterpriseGroup = 'none';
        view.enterpriseSort = 'attention';
      }
    }
    const large = total > LARGE_LIST_THRESHOLD;
    const opts = options || {};
    const controlsHtml = opts.controlsHtml || '';
    const searchable = opts.searchable !== false;
    if (!searchable) view.search = '';
    if (!filters || !filters.length) view.filter = 'all';
    const collapsibleFilters = opts.collapsibleFilters !== undefined
      ? !!opts.collapsibleFilters
      : (surface === 'work');

    let toolbarHtml = '';
    if (large && searchable) {
      const searchId = surface + '-list-search';
      toolbarHtml += '<div class="large-list-search"><label for="' + searchId + '">' +
        esc(FB.T('Search this list')) + '</label><div>' +
        '<input type="search" id="' + searchId + '" value="' +
        esc(view.search) + '" autocomplete="off" spellcheck="false" ' +
        'data-list-search data-list-focus-key="search" placeholder="' +
        esc(FB.T('Name, role, work, office, or realm')) + '">' +
        '<button type="button" class="btn small" data-list-clear ' +
        'data-list-focus-key="clear-search"' +
        (view.search ? '' : ' hidden') + ' aria-label="' +
        esc(FB.T('Clear list search')) + '">' + esc(FB.T('Clear')) +
        '</button></div></div>';
    }
    if (filters && filters.length) {
      toolbarHtml += '<div class="large-list-filters" role="group" aria-label="' +
        esc(FB.T('Filter list')) + '">';
      for (const filter of filters) {
        toolbarHtml += '<button type="button" class="btn small" data-list-filter="' +
          esc(filter.id) + '" data-list-focus-key="filter-' + esc(filter.id) +
          '" aria-pressed="' + (view.filter === filter.id) + '">' +
          esc(filter.label) + '</button>';
      }
      toolbarHtml += '</div>';
    }

    let h = '<div class="large-list-surface" data-large-list-surface="' +
      esc(surface) + '" data-large-list="' + (large ? 'true' : 'false') + '">';

    if (collapsibleFilters) {
      const state = largeListSectionState(surface, 'filters');
      const isCollapsed = !!state.collapsed;
      const headingId = surface + '-list-heading-filters';
      const bodyId = surface + '-list-body-filters';
      const filtersTitle = FB.T('Filters & sorting');
      const ariaLabel = FB.T('{section}: {action} section.', {
        section:filtersTitle,
        action:isCollapsed ? FB.T('Expand') : FB.T('Collapse')
      });
      h += '<section class="large-list-section large-list-filters-section" data-list-section="filters">' +
        '<h4 id="' + headingId + '" tabindex="-1" data-list-focus-key="heading-filters">' +
        '<button type="button" class="large-list-section-toggle large-list-filters-toggle" ' +
        'data-list-toggle="filters" data-list-focus-key="toggle-filters" ' +
        'aria-expanded="' + (!isCollapsed) + '" aria-controls="' + bodyId + '" ' +
        'aria-label="' + esc(ariaLabel) + '">' +
        '<span class="large-list-section-title">⚙ ' + esc(filtersTitle) + '</span>' +
        '<span class="large-list-section-caret" aria-hidden="true">' + (isCollapsed ? '▸' : '▾') + '</span>' +
        '</button></h4>' +
        '<div class="large-list-section-body large-list-filters-body" id="' + bodyId + '"' +
        (isCollapsed ? ' hidden' : '') + ' aria-labelledby="' + headingId + '">' +
        (controlsHtml || '') +
        (toolbarHtml ? '<div class="large-list-toolbar">' + toolbarHtml + '</div>' : '') +
        '</div></section>';
    } else {
      if (controlsHtml) h += controlsHtml;
      if (toolbarHtml) h += '<div class="large-list-toolbar">' + toolbarHtml + '</div>';
    }

    for (const section of sections) h += largeListSectionHtml(surface, section);
    return h + '</div>';
  }

  function visibleLargeListAction(button) {
    if (!button || button.hidden) return false;
    let node = button;
    while (node) {
      if (node.hidden) return false;
      node = node.parentElement;
    }
    return button.getClientRects().length > 0;
  }

  function largeListSearchText(row) {
    if (row._largeListSearchText !== undefined) {
      return row._largeListSearchText;
    }
    const source = row.closest('.large-list-work-card') || row;
    const copy = source.cloneNode(true);
    const hints = copy.querySelectorAll('.keyhint');
    for (let i = hints.length - 1; i >= 0; i--) {
      hints[i].parentNode.removeChild(hints[i]);
    }
    row._largeListSearchText = copy.textContent.toLocaleLowerCase();
    return row._largeListSearchText;
  }

  function refreshLargeListKeyhints(root) {
    if (root && $('genmodal').contains(root)) refreshModalShortcuts();
  }

  function applyLargeListView(root) {
    if (!root) return;
    const surface = root.getAttribute('data-large-list-surface');
    const view = largeListViews[surface];
    if (!view) return;
    const query = (view.search || '').trim().toLocaleLowerCase();
    const large = root.getAttribute('data-large-list') === 'true';
    const filters = root.querySelectorAll('[data-list-filter]');
    for (let i = 0; i < filters.length; i++) {
      filters[i].setAttribute('aria-pressed',
        filters[i].getAttribute('data-list-filter') === view.filter
          ? 'true' : 'false');
    }
    const clear = root.querySelector('[data-list-clear]');
    if (clear) clear.hidden = !view.search;

    const sections = root.querySelectorAll('[data-list-section]');
    for (let i = 0; i < sections.length; i++) {
      const section = sections[i];
      const sectionId = section.getAttribute('data-list-section');
      const state = largeListSectionState(surface, sectionId);
      const toggle = section.querySelector('[data-list-toggle]');
      const body = section.querySelector('.large-list-section-body');
      const caret = section.querySelector('.large-list-section-caret');
      body.hidden = !!state.collapsed;
      toggle.setAttribute('aria-expanded', state.collapsed ? 'false' : 'true');
      const sectionTitle = section.querySelector('.large-list-section-title');
      const sectionLabel = section.getAttribute('data-list-title') ||
        (sectionTitle ? sectionTitle.textContent : sectionId);
      toggle.setAttribute('aria-label', FB.T(
        '{section}: {action} section.', {
          section:sectionLabel,
          action:state.collapsed ? FB.T('Expand') : FB.T('Collapse')
        }));
      if (caret) caret.textContent = state.collapsed ? '▸' : '▾';

      const rows = section.querySelectorAll('[data-large-list-row]');
      let matched = 0, routineShown = 0, truncated = 0;
      for (let j = 0; j < rows.length; j++) {
        const row = rows[j];
        const attention = row.getAttribute('data-list-attention') === 'true';
        const states = (' ' + row.getAttribute('data-list-state') + ' ');
        const filterMatch = view.filter === 'all' ||
          (view.filter === 'attention' && attention) ||
          states.indexOf(' ' + view.filter + ' ') >= 0;
        const searchMatch = !query ||
          largeListSearchText(row).indexOf(query) >= 0;
        let show = filterMatch && searchMatch;
        if (show) {
          matched++;
          if (large && view.filter === 'all' && !query && !attention &&
              !(surface === 'work' && states.indexOf(' enterprise ') >= 0) &&
              !state.showAll) {
            if (routineShown >= LARGE_LIST_ROUTINE_BUDGET) {
              show = false;
              truncated++;
            } else {
              routineShown++;
            }
          }
        }
        row.hidden = !show;
        const card = row.closest('.large-list-work-card');
        if (card) card.hidden = !show;
      }
      const empty = section.querySelector('.large-list-empty');
      const noResults = section.querySelector('.large-list-no-results');
      const showAll = section.querySelector('[data-list-show-all]');
      if (empty) empty.hidden = rows.length !== 0 || empty.hasAttribute('data-list-content-only');
      if (noResults) noResults.hidden = rows.length === 0 || matched !== 0;
      if (showAll) showAll.hidden = !truncated || state.collapsed;
    }
    refreshLargeListKeyhints(root);
  }

  function largeListScrollContainer(surface) {
    return surface === 'network' ? $('sidebody') : $('gm-body');
  }

  function saveLargeListScroll(surface) {
    const container = largeListScrollContainer(surface);
    if (container && largeListViews[surface]) {
      largeListViews[surface].scrollTop = container.scrollTop;
    }
  }

  function initLargeListSurface(surface, options) {
    const opts = options || {};
    const root = document.querySelector(
      '[data-large-list-surface="' + surface + '"]');
    const view = largeListViews[surface];
    if (!root || !view) return;
    /* openModal's deferred first-control focus can fire before this deferred
       restoration and update view.focusKey through focusin. Keep the semantic
       return target from this render so generic autofocus cannot replace it. */
    const restoreFocusKey = opts.restoreFocus ? view.focusKey : null;
    const restoreScrollTop = view.scrollTop || 0;
    const search = root.querySelector('[data-list-search]');
    if (search) {
      search.addEventListener('input', function () {
        view.search = search.value;
        applyLargeListView(root);
      });
    } else {
      view.search = '';
    }
    const clear = root.querySelector('[data-list-clear]');
    if (clear) {
      clear.addEventListener('click', function () {
        view.search = '';
        search.value = '';
        applyLargeListView(root);
        search.focus();
      });
    }
    const filters = root.querySelectorAll('[data-list-filter]');
    for (let i = 0; i < filters.length; i++) {
      filters[i].addEventListener('click', function () {
        view.filter = filters[i].getAttribute('data-list-filter');
        applyLargeListView(root);
      });
    }
    const toggles = root.querySelectorAll('[data-list-toggle]');
    for (let i = 0; i < toggles.length; i++) {
      toggles[i].addEventListener('click', function () {
        const sectionId = toggles[i].getAttribute('data-list-toggle');
        const state = largeListSectionState(surface, sectionId);
        state.collapsed = !state.collapsed;
        if (sectionId === 'filters' && FB.game && FB.game.uiPrefs) {
          FB.game.uiPrefs.workFiltersCollapsed = state.collapsed;
          try { localStorage.setItem(FB.storageKey('fb_ui'), JSON.stringify(FB.game.uiPrefs)); } catch (e) {}
        }
        applyLargeListView(root);
      });
    }
    const showAll = root.querySelectorAll('[data-list-show-all]');
    for (let i = 0; i < showAll.length; i++) {
      showAll[i].addEventListener('click', function () {
        const sectionId = showAll[i].getAttribute('data-list-show-all');
        largeListSectionState(surface, sectionId).showAll = true;
        applyLargeListView(root);
        const toggle = root.querySelector(
          '[data-list-toggle="' + sectionId + '"]');
        if (toggle) toggle.focus({ preventScroll:true });
      });
    }
    root.addEventListener('focusin', function (event) {
      const target = event.target.closest &&
        event.target.closest('[data-list-focus-key]');
      if (target) view.focusKey = target.getAttribute('data-list-focus-key');
    });
    /* Pointer activation is not guaranteed to focus a button in every
       browser. Remember the semantic target before its click handler replaces
       this surface with a nested sheet, so Back can still restore it. */
    root.addEventListener('click', function (event) {
      const target = event.target.closest &&
        event.target.closest('[data-list-focus-key]');
      if (target) view.focusKey = target.getAttribute('data-list-focus-key');
    }, true);
    const container = largeListScrollContainer(surface);
    if (container) {
      container._largeListScrollSurface = surface;
      if (!container._largeListScrollBound) {
        container._largeListScrollBound = true;
        container.addEventListener('scroll', function () {
          const activeSurface = container._largeListScrollSurface;
          if (!activeSurface ||
              (activeSurface === 'network' && SH.activeTab !== 'network')) return;
          largeListViews[activeSurface].scrollTop = container.scrollTop;
        });
      }
    }
    applyLargeListView(root);
    setTimeout(function () {
      if (container) container.scrollTop = restoreScrollTop;
      if (!restoreFocusKey) return;
      const focusTargets = root.querySelectorAll('[data-list-focus-key]');
      let focus = null;
      for (let i = 0; i < focusTargets.length; i++) {
        if (focusTargets[i].getAttribute('data-list-focus-key') ===
            restoreFocusKey) {
          focus = focusTargets[i];
          break;
        }
      }
      if (focus && !focus.hidden && focus.getClientRects().length) {
        focus.focus({ preventScroll:true });
        return;
      }
      const fallback = search ||
        root.querySelector('[data-list-filter][aria-pressed="true"]') ||
        root.querySelector('[data-list-toggle]');
      if (fallback) fallback.focus({ preventScroll:true });
    }, 0);
  }

  /* Shared presentation for assets and persistent effects. The owning system
     supplies every value; this renderer leads with the consequence and keeps
     only the costs and terms that matter to the decision. */
  function assetSummaryValue(value, fallback) {
    const supplied = value !== undefined && value !== null && value !== '';
    const source = supplied ? value : fallback;
    if (source && typeof source === 'object') {
      return {
        text:source.text === undefined || source.text === null ? '' : String(source.text),
        tone:source.tone || ''
      };
    }
    return { text:String(source), tone:'' };
  }

  function assetEffectSummary(options) {
    const opts = options || {};
    const effect = assetSummaryValue(opts.effect, FB.T('No mechanical effect'));
    const scope = assetSummaryValue(opts.scope, '');
    const setup = assetSummaryValue(opts.setupCost, '');
    const recurring = assetSummaryValue(opts.recurringCost, '');
    const transfer = assetSummaryValue(opts.transferRule, '');
    const expiry = assetSummaryValue(opts.expiry, '');
    const none = FB.T('None');
    const noFixedEnd = FB.T('No fixed end');
    function useful(value) {
      return value.text && value.text !== none &&
        value.text !== FB.T('Not applicable');
    }
    const hasSetup = useful(setup);
    const hasRecurring = useful(recurring);
    const hasTransfer = useful(transfer);
    const hasExpiry = useful(expiry) && expiry.text !== noFixedEnd;
    let h = '<span class="asset-effect-summary' +
      (opts.compact ? ' compact' : '') + '" role="group" aria-label="' +
      esc(FB.T('What is at stake')) + '">' +
      '<span class="asset-effect-stakes' +
      (effect.tone ? ' ' + esc(effect.tone) : '') + '">' +
      esc(effect.text) + '</span>';
    if (useful(scope)) {
      h += '<span class="asset-effect-context">' + esc(scope.text) + '</span>';
    }
    if (hasSetup || hasRecurring) {
      h += '<span class="asset-effect-costs">';
      if (hasSetup) {
        h += '<span class="asset-effect-cost' +
          (setup.tone ? ' ' + esc(setup.tone) : '') + '"><b>' +
          esc(FB.T('Cost')) + '</b> ' + esc(setup.text) + '</span>';
      }
      if (hasRecurring) {
        h += '<span class="asset-effect-cost' +
          (recurring.tone ? ' ' + esc(recurring.tone) : '') + '"><b>' +
          esc(FB.T('Ongoing')) + '</b> ' + esc(recurring.text) + '</span>';
      }
      h += '</span>';
    }
    if (hasTransfer || hasExpiry) {
      const terms = [];
      if (hasTransfer) terms.push(transfer.text);
      if (hasExpiry) terms.push(expiry.text);
      h += '<span class="asset-effect-terms">' +
        esc(terms.join(' · ')) + '</span>';
    }
    return h + '</span>';
  }
  UI.assetEffectSummary = assetEffectSummary;

  function assetMoneyCost(amount, affordable) {
    const cost = FB.T('{money:amount}', { amount:Number(amount) || 0 });
    return affordable === false
      ? {
        text:FB.T('{cost} · not affordable', { cost:cost }),
        tone:'unaffordable'
      }
      : cost;
  }

  function assetSeasonalMoneyCost(amount) {
    amount = Number(amount) || 0;
    return amount
      ? FB.T('{money:amount} each season', { amount:amount })
      : FB.T('None');
  }

  /* Compact asset card: icon, name, one-line effect, optional meta line; the
     concise stakes summary and description sit behind the ? button — an inline
     toggle on touch/tablet layouts, replaced by the hover/focus side tooltip
     on desktop (never both at once; the CSS hides the ? where the tooltip
     serves). Callers compose the action
     buttons (raise, demolish) rendered inside the card head. */
  /* extra (optional): attrs, pre-escaped attributes for the card element,
     and html, pre-escaped facts shown after the effect line. */
  function assetCard(detId, icon, name, fxLine, metaLine, detailsHtml, actionsHtml, extra) {
    const metaText = typeof metaLine === 'object' && metaLine ? metaLine.text : metaLine;
    const metaTone = typeof metaLine === 'object' && metaLine && metaLine.tone
      ? ' ' + esc(metaLine.tone) : '';
    return '<div class="asset-owned-row settcard"' + (extra && extra.attrs || '') + '>' +
      '<div class="settcard-head"><b>' + icon + ' ' + esc(name) + '</b>' +
      '<span class="settcard-actions">' +
      '<button type="button" class="btn small settcard-info"' +
      ' aria-expanded="false" aria-controls="' + detId + '" title="' +
      esc(FB.T('Details')) + '" aria-label="' + esc(FB.T('Details')) +
      '">?</button>' + (actionsHtml || '') +
      '</span></div>' +
      (metaText
        ? '<div class="settcard-meta' + metaTone + '">' + esc(metaText) + '</div>' : '') +
      (fxLine
        ? '<div class="adesc settcard-fx">' + esc(fxLine) + '</div>' : '') +
      (extra && extra.html || '') +
      '<div class="settcard-details hidden" id="' + detId + '">' +
      detailsHtml + '</div></div>';
  }

  /* Building presentation groups read typed data only: a landmark field
     makes a landmark, an affinity field a special building, and every other
     building is general. */
  const BUILDING_GROUPS = ['general', 'special', 'landmark'];
  function buildingGroup(def) {
    return def && def.landmark ? 'landmark' : def && def.affinity ? 'special' : 'general';
  }
  function buildingGroupName(group) {
    return group === 'landmark' ? FB.T('Landmarks')
      : group === 'special' ? FB.T('Special buildings') : FB.T('General buildings');
  }
  /* A county's landmark records, standing and ruined. Anyone may read these
     public facts without seeing the holder's other works. */
  function countyLandmarkRecords(s, pid) {
    return FB.builtIn(s, pid).filter(function (r) {
      const def = r && FBDATA.buildings[r.id];
      return !!(def && def.landmark);
    });
  }
  /* Matching affinity buildings whose personal ruler bonus reaches the
     player's household: one row per building type, read the way the county
     building index records them for FB.buildingRulerBonuses. */
  function buildingRulerBonusSources(s) {
    const out = [], seen = Object.create(null);
    if (!s || !s.player || !FB.directSettlements || !FB.buildingOperations) return out;
    const table = FBDATA.buildings || {};
    let catalogue = false;
    for (const id in table) {
      const affinity = table[id] && table[id].affinity;
      if (affinity && affinity.rulerBonus && Object.keys(affinity.rulerBonus).length) {
        catalogue = true;
        break;
      }
    }
    if (!catalogue) return out;
    for (const site of FB.directSettlements(s)) {
      for (const r of FB.builtIn(s, site.provinceId)) {
        if (!r || r.ruined || r.s !== site.settlement || seen[r.id]) continue;
        if (!table[r.id] || !table[r.id].affinity) continue;
        const fx = FB.buildingOperations.effects(s, site.provinceId, r, r.id);
        if (!fx || fx.fort || !fx.rulerBonus || !fx.affinityStatus || !fx.affinityStatus.ruler) continue;
        if (r.institutionBinding && !FB.buildingInstitutionOperating(s, site.provinceId, r)) continue;
        seen[r.id] = true;
        out.push({ id:r.id, provinceId:site.provinceId, bonus:fx.rulerBonus });
      }
    }
    return out;
  }

  function bindCardInfoToggles(root) {
    root.querySelectorAll('.settcard-info').forEach(function (btn) {
      if (btn._settcardInfoBound) return;
      btn._settcardInfoBound = true;
      btn.addEventListener('click', function () {
        const det = $(btn.getAttribute('aria-controls'));
        if (!det) return;
        const opening = det.classList.contains('hidden');
        det.classList.toggle('hidden', !opening);
        btn.setAttribute('aria-expanded', opening ? 'true' : 'false');
        const label = opening ? FB.T('Hide details') : FB.T('Details');
        btn.title = label;
        btn.setAttribute('aria-label', label);
      });
    });
  }

  /* Shared presentation for choosing a person for a role. Callers supply the
     mechanic-specific eligibility and preview rows; the card owns only safe
     markup, selection state, and the common keyboard/mobile button shape. */
  let personAssignmentCardSeq = 0;
  function personAssignmentCard(options) {
    const opts = options || {};
    const eligible = opts.eligible !== false;
    const disabled = !!opts.disabled || !eligible;
    const selected = !!opts.selected;
    const person = opts.person || null;
    const name = opts.name || (person ? person.name : FB.T('Unknown candidate'));
    const eligibility = opts.eligibility ||
      (selected ? FB.T('Currently assigned') :
        (eligible ? FB.T('Eligible') : FB.T('Unavailable')));
    const data = opts.data || {};
    const rows = opts.rows || [];
    const detailsId = opts.detailsId ||
      'person-assignment-details-' + (++personAssignmentCardSeq);
    const faceState = opts.faceState || (selected ? FB.T('Currently assigned') :
      (eligible ? FB.T('Eligible') : FB.T('Unavailable')));
    let attrs = '';
    for (const key in data) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      const attr = String(key).replace(/([A-Z])/g, '-$1').toLowerCase();
      attrs += ' data-' + attr + '="' + esc(data[key]) + '"';
    }
    if (opts.id) attrs += ' id="' + esc(opts.id) + '"';
    let art = opts.art || '';
    if (!art && person) art = FB.faceTag(person, 40, 46);
    if (!art && opts.icon) {
      art = '<span class="person-assignment-icon" aria-hidden="true">' +
        esc(opts.icon) + '</span>';
    }
    let details = '<div class="person-assignment-detail-status"><b>' +
      esc(FB.T('Status')) + '</b><span>' + esc(eligibility) + '</span></div>';
    if (rows.length) {
      details += '<span class="person-assignment-rows">';
      for (const row of rows) {
        if (!row || row.value === undefined || row.value === null || row.value === '') continue;
        details += '<span class="person-assignment-row' +
          (row.kind === 'consequence' ? ' consequence' : '') + '">' +
          '<span class="person-assignment-label">' + esc(FB.T(row.label)) + '</span>' +
          '<span class="person-assignment-value">' + esc(row.value) + '</span></span>';
      }
      details += '</span>';
    }
    let h = '<div class="person-assignment-shell settcard"' +
      (disabled ? ' tabindex="0" aria-describedby="' + esc(detailsId) + '"' : '') +
      '><button type="button" ' +
      'class="actionbtn person-assignment-card' +
      (selected ? ' selected' : '') + (!eligible ? ' unavailable' : '') +
      '"' + attrs + (disabled ? ' disabled' : '') +
      ' aria-pressed="' + (selected ? 'true' : 'false') +
      '" aria-describedby="' + esc(detailsId) + '">' +
      '<span class="person-assignment-head">' +
      '<span class="person-assignment-choice" aria-hidden="true">' +
      (selected ? '◉' : '○') + '</span>' + art +
      '<span class="person-assignment-name">' + esc(name) + '</span>' +
      '<span class="person-assignment-state' + (opts.working ? ' working' : '') + '">' + esc(faceState) + '</span>' +
      '</span></button><span class="settcard-actions person-assignment-actions">' +
      '<button type="button" class="btn small settcard-info" aria-expanded="false" ' +
      'aria-controls="' + esc(detailsId) + '" title="' + esc(FB.T('Details')) +
      '" aria-label="' + esc(FB.T('Details')) + '">?</button></span>' +
      '<div class="settcard-details person-assignment-details hidden" id="' +
      esc(detailsId) + '">' + details + '</div></div>';
    return h;
  }
  UI.personAssignmentCard = personAssignmentCard;

  /* Shared decision-review layout. Facts sit in a Governance-style card of
     label/value rows, named people keep their portraits, and every gameplay
     action is a full-width card whose short cost or state stays on its face
     while the consequence audit lives in the shared Details tooltip or ?
     disclosure. A disabled action's card stays focusable for keyboard users. */
  function rawKv(label, valueHtml) {
    return '<div class="kv"><span>' + esc(label) + '</span><b>' + valueHtml + '</b></div>';
  }
  function reviewFactsCard(title, bodyHtml, attrs) {
    return '<section class="governance-card review-fact-card"' + (attrs || '') + '>' +
      (title ? '<h4>' + esc(title) + '</h4>' : '') + bodyHtml + '</section>';
  }
  function reviewPersonHtml(person, role, id) {
    const inner = '<span class="large-list-row-main">' + FB.faceTag(person, 34, 40) +
      '<span class="large-list-row-copy"><span class="large-list-row-title">' +
      esc(FB.fullName(person)) + '</span>' +
      (role ? '<span class="adesc">' + esc(role) + '</span>' : '') + '</span></span>';
    return id
      ? '<button type="button" class="actionbtn large-list-row review-person" id="' +
        esc(id) + '">' + inner + '</button>'
      : '<div class="large-list-row review-person">' + inner + '</div>';
  }
  function reviewPeopleHtml(rows) {
    return rows ? '<div class="review-people">' + rows + '</div>' : '';
  }
  /* One labelled form row: the label above a full-width control, tied to it by
     for and id. opts: id (the control id), label (already translated), control
     (the control markup carrying that id), hint, error (already translated),
     hintSlot and errorSlot (keep an empty hint or error line that a live
     review fills), short (two short rows may share a line on wide screens).
     The control stays with its caller; the row owns only placement. */
  function formRow(opts) {
    const id = String(opts.id);
    return '<div class="form-row' + (opts.short ? ' form-row-short' : '') + '" data-form-row="' + esc(id) + '">' +
      '<label class="form-row-label" for="' + esc(id) + '">' + esc(opts.label) + '</label>' +
      opts.control +
      (opts.hint || opts.hintSlot ? '<span class="form-row-hint" id="' + esc(id) + '-hint">' + esc(opts.hint || '') + '</span>' : '') +
      (opts.error || opts.errorSlot ? '<span class="form-row-error" id="' + esc(id) + '-error" role="alert">' +
        esc(opts.error || '') + '</span>' : '') +
      '</div>';
  }
  function formRowsHtml(rows) {
    return rows ? '<div class="form-rows">' + rows + '</div>' : '';
  }
  /* A file picker in the game's own style: the button opens the browser's file
     window and the line under it names the chosen file. opts: id and accept of
     the real file input, which stays in the page out of sight, label (its name)
     and empty (the line before a choice, already translated). */
  function filePickerHtml(opts) {
    const id = esc(opts.id);
    return '<div class="file-picker"><button type="button" class="btn" data-file-pick="' + id +
      '" aria-describedby="' + id + '-name">' + esc(FB.T('Choose a file…')) + '</button>' +
      '<p class="hint" id="' + id + '-name" role="status">' + esc(opts.empty || FB.T('No file chosen.')) + '</p>' +
      '<input type="file" id="' + id + '" accept="' + esc(opts.accept) + '" aria-label="' + esc(opts.label) +
      '" tabindex="-1" aria-hidden="true"></div>';
  }
  function bindFilePickers(root) {
    root.querySelectorAll('[data-file-pick]').forEach(function (button) {
      const input = $(button.getAttribute('data-file-pick')), name = $(input.id + '-name');
      const empty = name.textContent;
      button.addEventListener('click', function () { input.click(); });
      input.addEventListener('change', function () {
        name.textContent = input.files[0] ? input.files[0].name : empty;
      });
    });
  }
  /* A whole-number control for a form row: the field between minus and plus
     buttons of at least 44px. opts: id, value, min and max (null for none),
     label (already translated, for the buttons' names) and describedBy (the
     ids of the row's hint and error lines). The buttons step within
     the limits and then fire input and change on the field, so its owner reacts
     as to typing; typing stays free, so the owner can show a value outside. */
  function stepperControl(opts) {
    const id = String(opts.id);
    function limit(name, value) {
      return value === null || value === undefined ? '' : ' ' + name + '="' + esc(value) + '"';
    }
    function step(direction, name) {
      return '<button type="button" class="btn form-row-step" data-step-for="' + esc(id) + '" data-step="' +
        direction + '" aria-label="' + esc(name) + '" title="' + esc(name) + '">' + (direction < 0 ? '−' : '+') + '</button>';
    }
    return '<div class="form-row-stepper">' + step(-1, FB.T('Decrease {field}', { field:opts.label })) +
      '<input id="' + esc(id) + '" type="number" inputmode="numeric" step="1"' + limit('min', opts.min) +
      limit('max', opts.max) + limit('aria-describedby', opts.describedBy || null) + ' value="' + esc(opts.value) + '">' +
      step(1, FB.T('Increase {field}', { field:opts.label })) + '</div>';
  }
  function bindFormSteppers(root) {
    root.querySelectorAll('.form-row-step').forEach(function (btn) {
      if (btn._formStepBound) return;
      btn._formStepBound = true;
      btn.addEventListener('click', function () {
        const field = $(btn.getAttribute('data-step-for'));
        if (!field || field.disabled) return;
        const direction = Number(btn.getAttribute('data-step'));
        const min = field.min === '' ? -Infinity : Number(field.min);
        const max = field.max === '' ? Infinity : Math.max(min, Number(field.max));
        const typed = field.value.trim() === '' ? NaN : Number(field.value);
        let next = isFinite(typed) ? Math.round(typed) + direction : (direction > 0 ? min : max);
        if (!isFinite(next)) next = 0;
        next = Math.min(max, Math.max(min, next));
        if (String(next) === field.value) return;
        field.value = String(next);
        field.dispatchEvent(new Event('input', { bubbles:true }));
        field.dispatchEvent(new Event('change', { bubbles:true }));
      });
    });
  }
  function reviewActionCardHtml(opts) {
    const detailsId = opts.detailsId || (opts.id ? opts.id + '-details' : '');
    const hasDetails = !!(opts.details && detailsId);
    let attrs = opts.id ? ' id="' + esc(opts.id) + '"' : '';
    const data = opts.data || {};
    for (const key in data) {
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      attrs += ' data-' + String(key).replace(/([A-Z])/g, '-$1').toLowerCase() +
        '="' + esc(data[key]) + '"';
    }
    if (hasDetails) {
      attrs += ' data-action-tooltip data-tooltip-anchor="control" aria-describedby="' +
        esc(detailsId) + '"';
    }
    return '<div class="settcard modal-action-card review-action-card"' +
      (opts.disabled && hasDetails ? ' tabindex="0" aria-describedby="' + esc(detailsId) + '"' : '') +
      '><div class="settcard-head"><button type="button" class="actionbtn' +
      (opts.danger ? ' danger' : '') + (opts.closed ? ' is-closed' : '') + '"' + attrs +
      (opts.disabled ? ' disabled' : '') + '>' + (opts.labelHtml || esc(opts.label)) +
      (opts.note ? '<span class="adesc' +
        (opts.warn && !opts.disabled && !opts.closed ? ' review-note-warn' : '') + '">' +
        esc(opts.note) + '</span>' : '') + '</button>' +
      (hasDetails ? '<span class="settcard-actions"><button type="button" ' +
        'class="btn small settcard-info" aria-expanded="false" aria-controls="' +
        esc(detailsId) + '" title="' + esc(FB.T('Details')) + '" aria-label="' +
        esc(FB.T('Details')) + '">?</button></span>' : '') + '</div>' +
      (hasDetails ? '<div class="settcard-details hidden" id="' + esc(detailsId) + '">' +
        opts.details + '</div>' : '') + '</div>';
  }
  function reviewActionsHtml(cardsHtml) {
    return cardsHtml ? '<div class="modal-body-actions review-actions">' + cardsHtml + '</div>' : '';
  }

  /* A group of entries, or one entry, that opens in place. opts: id (names the
     fold), title, state (short text at the end of the line, good colors it),
     open, body, attrs. group draws a section heading; otherwise the fold is a
     list row with a second line (note) and a portrait (faceHtml). Texts are
     already translated. The sheet keeps the open folds with openFolds. */
  function foldHtml(opts) {
    const bodyId = 'fold-' + opts.id, open = !!opts.open;
    const title = '<span class="large-list-' + (opts.group ? 'section' : 'row') + '-title">' + esc(opts.title) + '</span>';
    return '<section class="' + (opts.group ? 'large-list-section fold-group' : 'fold-row') + '"' + (opts.attrs || '') + '>' +
      '<button type="button" class="' + (opts.group ? 'large-list-section-toggle' : 'actionbtn large-list-row') +
      '" data-fold="' + esc(opts.id) + '" aria-expanded="' + open + '" aria-controls="' + esc(bodyId) + '">' +
      (opts.group ? title : '<span class="large-list-row-main">' + (opts.faceHtml || '') +
        '<span class="large-list-row-copy">' + title +
        (opts.note ? '<span class="adesc">' + esc(opts.note) + '</span>' : '') + '</span></span>') +
      '<span class="large-list-face-state' + (opts.good ? ' op-good' : '') + '">' + esc(opts.state === undefined ? '' : opts.state) + '</span>' +
      '<span class="large-list-section-caret" aria-hidden="true">' + (open ? '▾' : '▸') + '</span></button>' +
      '<div class="' + (opts.group ? 'large-list-section-body' : 'fold-row-body') + (open ? '' : ' hidden') +
      '" id="' + esc(bodyId) + '">' + opts.body + '</div></section>';
  }
  function setFold(button, open) {
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('.large-list-section-caret').textContent = open ? '▾' : '▸';
    $(button.getAttribute('aria-controls')).classList.toggle('hidden', !open);
  }
  function bindFolds(root, onToggle) {
    root.querySelectorAll('[data-fold]').forEach(function (button) {
      button.addEventListener('click', function () {
        const open = button.getAttribute('aria-expanded') !== 'true';
        setFold(button, open);
        if (onToggle) onToggle(button.dataset.fold, open);
      });
    });
  }
  function openFolds(root) {
    return Array.from(root.querySelectorAll('[data-fold][aria-expanded="true"]')).map(function (button) {
      return button.dataset.fold;
    });
  }

  /* A sheet divided into sections behind one strip of tabs. sections holds
     { id, title, html } with titles already translated. Only the open section
     scrolls; the strip and the footer stay in place. */
  function sectionTabsHtml(prefix, label, sections, selectedId) {
    let nav = '<nav class="governance-nav section-tabs" role="tablist" aria-label="' + esc(label) + '">', panels = '';
    sections.forEach(function (section) {
      const open = section.id === selectedId, tabId = prefix + '-tab-' + section.id, panelId = prefix + '-' + section.id;
      nav += '<button type="button" class="btn small" role="tab" id="' + tabId + '" data-ui-section-hotkey="' + esc(section.id) +
        '" aria-controls="' + panelId + '" aria-selected="' + open + '" tabindex="' + (open ? '0' : '-1') + '">' + esc(section.title) + '</button>';
      panels += '<section id="' + panelId + '" role="tabpanel" aria-labelledby="' + tabId + '"' + (open ? '' : ' hidden') + '>' + section.html + '</section>';
    });
    return nav + '</nav><div class="section-panels" data-modal-scroll>' + panels + '</div>';
  }
  function bindSectionTabs(root, onSelect) {
    const tabs = Array.from(root.querySelectorAll('.section-tabs > [role="tab"]'));
    function show(tab) {
      const nav = tab.parentNode, strip = nav.getBoundingClientRect(), box = tab.getBoundingClientRect();
      if (box.left < strip.left) nav.scrollLeft -= strip.left - box.left;
      else if (box.right > strip.right) nav.scrollLeft += box.right - strip.right;
    }
    function select(tab) {
      tabs.forEach(function (node) {
        node.setAttribute('aria-selected', String(node === tab));
        node.tabIndex = node === tab ? 0 : -1;
        $(node.getAttribute('aria-controls')).hidden = node !== tab;
      });
      root.querySelector('.section-panels').scrollTop = 0;
      show(tab);
      onSelect(tab.dataset.uiSectionHotkey);
    }
    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () { select(tab); tab.focus({ preventScroll:true }); });
      tab.addEventListener('keydown', function (event) {
        const next = { ArrowRight:(index + 1) % tabs.length, ArrowLeft:(index + tabs.length - 1) % tabs.length,
          Home:0, End:tabs.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(tabs[next]);
        tabs[next].focus();
      });
      if (tab.tabIndex === 0) show(tab);
    });
  }

  const INTERACTION_GROUP_ORDER = [
    'relationship', 'gift', 'travel', 'diplomacy',
    'feudal', 'war', 'management'
  ];
  const INTERACTION_GROUP_LABELS = {
    relationship:'Relationship & attention',
    gift:'Gifts & material support',
    travel:'Travel & personal contact',
    diplomacy:'Diplomacy & commitments',
    feudal:'Feudal & governance',
    war:'Hostility & war',
    management:'Focused management'
  };

  function interactionActionRow(action) {
    const enabled = action.enabled !== false;
    const detail = action.detail || '';
    const blocked = !enabled && action.blockedReason
      ? action.blockedReason : '';
    const consequence = action.consequence || '';
    /* A blocking reason replaces the normal cost/effect copy. Showing all
       three makes unavailable rows harder to scan and repeats the same gate. */
    const visibleDetail = blocked ? '' : detail;
    const visibleConsequence = blocked ? '' : consequence;
    const accessibleParts = [action.label, visibleDetail, blocked,
      visibleConsequence]
      .filter(function (part, index, parts) {
        return !!part && parts.indexOf(part) === index;
      });
    const accessible = accessibleParts.join('. ');
    const detailsId = 'interaction-action-details-' + String(action.id)
      .replace(/[^A-Za-z0-9_-]/g, '-');
    let details = '';
    if (visibleDetail) {
      details += '<div class="interaction-action-detail">' +
        esc(visibleDetail) + '</div>';
    }
    if (blocked) {
      details += '<div class="interaction-blocked">' +
        esc(FB.T('Unavailable: {reason}', { reason:blocked })) + '</div>';
    }
    if (visibleConsequence) {
      details += '<div class="interaction-consequence">' +
        esc(visibleConsequence) + '</div>';
    }
    return '<div class="settcard interaction-action-entry">' +
      '<button type="button" class="actionbtn interaction-action" ' +
      'data-interaction-action="' + esc(action.id) + '"' +
      (action.domId ? ' id="' + esc(action.domId) + '"' : '') +
      (enabled ? '' : ' disabled') +
      ' aria-label="' + esc(accessible) + '">' +
      '<span class="interaction-action-label">' + esc(action.label) +
      '</span></button><span class="settcard-actions">' +
      '<button type="button" class="btn small settcard-info" ' +
      'aria-expanded="false" aria-controls="' + esc(detailsId) +
      '" title="' + esc(FB.T('Details')) + '" aria-label="' +
      esc(FB.T('Details')) + '">?</button></span>' +
      '<div class="settcard-details interaction-action-details hidden" id="' +
      esc(detailsId) + '">' + details + '</div></div>';
  }
  UI.interactionActionRow = interactionActionRow;

  function interactionCardHtml(model) {
    if (!model) return '';
    let h = '<section class="interaction-card" data-interaction-kind="' +
      esc(model.target.kind) + '" data-interaction-target="' +
      esc(model.target.id) + '">';
    if (model.showContext !== false && model.context && model.context.length) {
      h += '<div class="interaction-context" role="list" aria-label="' +
        esc(FB.T('Identity and context')) + '">';
      for (const row of model.context) {
        if (!row || row.value === undefined || row.value === null ||
            row.value === '') continue;
        h += '<div class="interaction-context-row" role="listitem">' +
          '<span>' + esc(row.label) + '</span><b>' +
          esc(row.value) + '</b></div>';
      }
      h += '</div>';
    }
    if (model.standing) {
      h += '<div class="interaction-standing">' +
        '<div><span>' + esc(FB.T('Standing')) + '</span>' +
        standingSpan(model.standing.value) + '</div>' +
        '<p>' + esc(model.standing.explanation || '') + '</p></div>';
    }
    if (model.commitments && model.commitments.length) {
      h += '<div class="interaction-commitments" role="list" aria-label="' +
        esc(FB.T('Current commitments and urgent state')) + '">';
      for (const commitment of model.commitments) {
        const detail = commitment.detailHtml === undefined
          ? esc(commitment.detail) : commitment.detailHtml;
        h += '<div class="interaction-commitment' +
          (commitment.urgent ? ' urgent' : '') +
          '" role="listitem" data-interaction-commitment="' +
          esc(commitment.id) + '"><b>' + esc(commitment.label) +
          '</b><span>' + detail + '</span></div>';
      }
      h += '</div>';
    }
    const actions = model.actions || [];
    for (const group of INTERACTION_GROUP_ORDER) {
      const grouped = actions.filter(function (action) {
        return action.group === group;
      });
      if (!grouped.length) continue;
      h += '<section class="interaction-action-group" data-interaction-group="' +
        group + '"><h4>' +
        esc(FB.T(INTERACTION_GROUP_LABELS[group])) + '</h4>';
      for (const action of grouped) h += interactionActionRow(action);
      h += '</section>';
    }
    return h + '</section>';
  }
  UI.interactionCardHtml = interactionCardHtml;

  function wireInteractionCard(model, handler) {
    const card = document.querySelector(
      '[data-interaction-kind="' + model.target.kind + '"]');
    if (!card) return;
    bindCardInfoToggles(card);
    const buttons = card.querySelectorAll('[data-interaction-action]');
    const byId = {};
    for (const action of model.actions || []) byId[action.id] = action;
    for (let i = 0; i < buttons.length; i++) {
      let hint = null;
      for (let ci = 0; ci < buttons[i].children.length; ci++) {
        if (buttons[i].children[ci].classList.contains('keyhint')) {
          hint = buttons[i].children[ci];
          break;
        }
      }
      const label = buttons[i].querySelector('.interaction-action-label');
      if (hint && label) label.appendChild(hint);
      buttons[i].addEventListener('click', function () {
        const action = byId[buttons[i].dataset.interactionAction];
        if (action && action.enabled !== false) handler(action);
      });
    }
  }

  /* Mobile browser history mirrors panel changes and temporary UI layers, never
     simulation actions. The entries keep the current URL unchanged so the same
     code works from file://, the standalone site, and itch's iframe. A layer
     owns a raw close/reopen pair; Back traversals invoke those directly, while
     visible Close buttons dismiss first and then consume their owned entry. */
  const MOBILE_NAV_QUERY = '(max-width: 820px), (max-height: 520px)';
  const mobileNavEmbedded = window.self !== window.top;
  let mobileNavSession = '';
  let mobileNavSerial = 0;
  let mobileNavReady = false;
  let mobileNavDepth = 0;
  let mobileNavLayers = [];
  let mobileNavQueued = [];
  let mobileNavPendingBack = false;
  let mobileNavApplying = false;
  let mobileNavNeedsReset = false;

  function mobileLayoutNow() {
    if (window.matchMedia) return window.matchMedia(MOBILE_NAV_QUERY).matches;
    return window.innerWidth <= 820 || window.innerHeight <= 520;
  }

  function mobileNavState(depth) {
    return {
      fallowbornNav:1,
      session:mobileNavSession,
      depth:depth
    };
  }

  function mobileNavOwns(state) {
    return !!state && state.fallowbornNav === 1 &&
      state.session === mobileNavSession;
  }

  function mobileNavCanBack(layer) {
    if (!layer || !layer.visible || !layer.canBack) return false;
    try {
      return !!layer.canBack();
    } catch (err) {
      return false;
    }
  }

  /* Equipment navigation lives in the shared footer on every platform. */
  function mobileNavSyncBackControls() {
    const equipment = $('equip-picker-history-back');
    const overlay = $('equip-picker-overlay');
    if (equipment) equipment.classList.add('hidden');
    if (overlay) overlay.classList.remove('embedded-history-back');
  }

  function mobileNavStartNow() {
    mobileNavReady = false;
    mobileNavDepth = 0;
    mobileNavLayers = [];
    mobileNavQueued = [];
    mobileNavPendingBack = false;
    mobileNavNeedsReset = false;
    mobileNavSyncBackControls();
    if (!mobileLayoutNow() || !window.history ||
      typeof window.history.pushState !== 'function' ||
      typeof window.history.replaceState !== 'function') return false;
    mobileNavSession = 'fb-' + Date.now().toString(36) + '-' + (++mobileNavSerial);
    try {
      window.history.replaceState(mobileNavState(0), '');
      mobileNavReady = true;
    } catch (err) {
      mobileNavReady = false; // buttons remain the complete fallback path
    }
    mobileNavSyncBackControls();
    return mobileNavReady;
  }

  function mobileNavStart() {
    if (mobileNavPendingBack || (mobileNavReady && mobileNavDepth > 0)) {
      mobileNavNeedsReset = true;
      if (!mobileNavPendingBack && mobileNavDepth > 0) {
        mobileNavPendingBack = true;
        mobileNavSyncBackControls();
        try {
          window.history.go(-mobileNavDepth);
        } catch (err) {
          mobileNavPendingBack = false;
          mobileNavStartNow();
        }
      }
      return;
    }
    mobileNavStartNow();
  }

  function mobileNavEnsure() {
    if (mobileNavReady) return true;
    if (!FB.state || $('game').classList.contains('hidden') || !mobileLayoutNow()) return false;
    return mobileNavStartNow();
  }

  function mobileNavCommitLayer(layer) {
    const depth = mobileNavDepth + 1;
    try {
      window.history.pushState(mobileNavState(depth), '');
    } catch (err) {
      mobileNavReady = false;
      mobileNavQueued = [];
      mobileNavSyncBackControls();
      return false;
    }
    mobileNavLayers.length = depth + 1; // a new branch discards old Forward layers
    mobileNavLayers[depth] = layer;
    mobileNavDepth = depth;
    mobileNavSyncBackControls();
    return true;
  }

  function mobileNavPush(kind, close, reopen, isOpen, canBack) {
    if (mobileNavApplying || !mobileNavEnsure()) return false;
    const layer = {
      kind:kind,
      close:close,
      reopen:reopen,
      isOpen:isOpen,
      canBack:canBack,
      visible:true
    };
    if (mobileNavPendingBack) {
      mobileNavQueued.push(layer);
      return true;
    }
    return mobileNavCommitLayer(layer);
  }

  function mobileNavRequestBack() {
    if (!mobileNavReady || mobileNavDepth <= 0 || mobileNavPendingBack) return;
    mobileNavPendingBack = true;
    mobileNavSyncBackControls();
    try {
      window.history.back();
    } catch (err) {
      mobileNavPendingBack = false;
      mobileNavReady = false;
      mobileNavSyncBackControls();
    }
  }

  /* Mark any matching visible layer closed, even when another layer is above
     it (departing from a travel picker closes both picker and review modal).
     Once the top entry pops, invisible entries are skipped automatically. */
  function mobileNavClosed(kind, discard) {
    if (mobileNavApplying || !mobileNavReady) return false;
    for (let depth = mobileNavDepth; depth > 0; depth--) {
      const layer = mobileNavLayers[depth];
      if (!layer || layer.kind !== kind || !layer.visible) continue;
      layer.visible = false;
      if (discard) layer.reopen = null;
      if (depth === mobileNavDepth) mobileNavRequestBack();
      return true;
    }
    return false;
  }

  function mobileNavClosedAll(kind, discard) {
    if (mobileNavApplying || !mobileNavReady) return false;
    if (discard) {
      mobileNavQueued = mobileNavQueued.filter(function (layer) { return layer.kind !== kind; });
      // Explicit Close also invalidates Forward entries from this dismissed flow.
      for (const layer of mobileNavLayers) {
        if (layer && layer.kind === kind) layer.reopen = null;
      }
    }
    let found = false;
    for (let depth = mobileNavDepth; depth > 0; depth--) {
      const layer = mobileNavLayers[depth];
      if (!layer || layer.kind !== kind || !layer.visible) continue;
      layer.visible = false;
      if (discard) layer.reopen = null;
      found = true;
    }
    if (found) mobileNavSkipClosedTop();
    mobileNavSyncBackControls();
    return found;
  }

  function mobileNavFlushQueued() {
    if (!mobileNavReady || mobileNavPendingBack || mobileNavNeedsReset) return;
    const queued = mobileNavQueued;
    mobileNavQueued = [];
    for (let i = 0; i < queued.length; i++) {
      const layer = queued[i];
      if (layer.isOpen && !layer.isOpen()) continue;
      if (!mobileNavCommitLayer(layer)) break;
    }
  }

  function mobileNavSkipClosedTop() {
    const layer = mobileNavLayers[mobileNavDepth];
    if (mobileNavDepth > 0 && layer && !layer.visible) {
      mobileNavRequestBack();
      return true;
    }
    return false;
  }

  function mobileNavPop(event) {
    if (!mobileNavReady) return;
    const state = event.state;
    if (!mobileNavOwns(state)) {
      mobileNavReady = false;
      mobileNavQueued = [];
      mobileNavPendingBack = false;
      mobileNavSyncBackControls();
      return;
    }
    const target = Math.max(0, Math.min(state.depth || 0, mobileNavLayers.length - 1));
    const wasPending = mobileNavPendingBack;
    mobileNavPendingBack = false;

    /* A non-dismissible sheet may have a deliberate in-game choice instead of
       a generic Back path. Restore its entry rather than bypassing the choice. */
    if (!wasPending && target < mobileNavDepth) {
      for (let depth = mobileNavDepth; depth > target; depth--) {
        const layer = mobileNavLayers[depth];
        if (layer && layer.visible && layer.canBack && !layer.canBack()) {
          try { window.history.go(mobileNavDepth - target); } catch (err) { /* fallback buttons remain */ }
          return;
        }
      }
    }

    mobileNavApplying = true;
    if (target < mobileNavDepth) {
      for (let depth = mobileNavDepth; depth > target; depth--) {
        const layer = mobileNavLayers[depth];
        if (layer && layer.visible) {
          layer.close();
          layer.visible = false;
        }
      }
    } else if (target > mobileNavDepth) {
      for (let depth = mobileNavDepth + 1; depth <= target; depth++) {
        const layer = mobileNavLayers[depth];
        if (layer && !layer.visible && layer.reopen) {
          layer.reopen();
          layer.visible = true;
        }
      }
    }
    mobileNavApplying = false;
    mobileNavDepth = target;

    if (mobileNavNeedsReset && mobileNavDepth === 0) {
      mobileNavStartNow();
      return;
    }
    if (mobileNavNeedsReset && mobileNavDepth > 0) {
      mobileNavPendingBack = true;
      mobileNavSyncBackControls();
      try {
        window.history.go(-mobileNavDepth);
      } catch (err) {
        mobileNavPendingBack = false;
        mobileNavStartNow();
      }
      return;
    }
    if (mobileNavSkipClosedTop()) return;
    mobileNavFlushQueued();
    mobileNavSyncBackControls();
  }

  /* ================= screens ================= */
  function paintTitleCrest() {
    const crest = $('titlecrest');
    return !!(crest && FB.drawCrest && FB.drawCrest(crest, 'Fallowborn', null));
  }
  UI.paintTitleCrest = paintTitleCrest;

  /* restore, for a Back into a setup list: { scrollTop, focus } returns the
     player to the chosen card instead of the top of the list. */
  UI.showScreen = function (id, restore) {
    UI.coachmarkReset(); // a screen switch retires any lesson in flight
    if (id !== null && SH.travelPicker) {
      SH.closeTravelPicker(false);
      mobileNavClosed('travel-picker', true);
    }
    for (const sid of ['loading', 'title', 'bookmarks', 'newgame', 'pickprov', 'chargen']) {
      const el = $(sid);
      el.classList.toggle('hidden', sid !== id);
      el.classList.remove('asbar');
    }
    $('game').classList.toggle('hidden', id !== null);
    /* Canvas backing stores may be discarded while the title is hidden,
       especially after compiling a world on a memory-constrained phone.
       Repaint on every title transition instead of relying on the boot draw. */
    if (id === 'title') paintTitleCrest();
    /* the birthplace and character screens put their Back button in the
       bottom-left corner the title music controls occupy — CSS hides the
       controls there on phone-sized screens */
    document.body.classList.toggle('ng-back-corner',
      id === 'pickprov' || id === 'chargen');
    if (FB.music && FB.music.refreshTitleToggle) FB.music.refreshTitleToggle();
    if (id === null && UI.resizeMobilePanes) UI.resizeMobilePanes();
    const restoreScroll = restore && typeof restore.scrollTop === 'number' ? restore.scrollTop : null;
    if (id && restoreScroll !== null) $(id).scrollTop = restoreScroll;
    if (id && id !== 'loading') {
      setTimeout(function () {
        const scr = $(id);
        if (scr.classList.contains('hidden')) return;
        const wanted = restore && restore.focus && restore.focus.isConnected &&
          !restore.focus.disabled && restore.focus.getClientRects().length ? restore.focus : null;
        /* the first editable field or enabled button that is actually shown */
        const b = wanted || [].filter.call(
          scr.querySelectorAll('input[type=text]:not([readonly]), button:not(:disabled):not(.hidden)'),
          function (el) { return el.getClientRects().length > 0; })[0];
        if (restoreScroll !== null) scr.scrollTop = restoreScroll;
        if (b) b.focus(restore ? { preventScroll:true } : undefined);
      }, 0);
    }
  };

  UI.showGame = function () {
    if (SH.travelPicker) {
      SH.closeTravelPicker(false);
      mobileNavClosed('travel-picker', true);
    }
    UI.showScreen(null);
    document.body.classList.remove('showself');
    mobileNavStart();
    SH.crestKey = ''; // a new life or loaded save must never keep the old crest
    resetPanelMarkup();
    if (FB.clearPortraitCache) FB.clearPortraitCache();
    SH.logRenderedTail = null; SH.logRenderedLen = -1;
    SH.logRenderedHeader = ''; SH.logRenderedLocale = '';
    SH.logRenderedFilter = '';
    FB.map.resize();
    FB.map.request();
  };

  /* ================= toasts (tap one to dismiss it) ================= */
  let toastLayoutFrame = 0;
  function layoutMapToastsNow() {
    toastLayoutFrame = 0;
    const box = $('toasts');
    const map = $('mapwrap');
    if (!box || !map) return;
    box.classList.remove('toast-rail-overlay');
    box.style.removeProperty('top');
    box.style.removeProperty('bottom');
    box.style.removeProperty('max-height');
    box.style.removeProperty('transform');
    const portrait = typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 820px) and (orientation: portrait)').matches;
    if (!portrait || !box.children.length) return;

    /* The bounded portrait map has room for either the ordinary bottom toast
       rail or a large map sheet. When a sheet is open, start the rail just
       beneath its actual rendered edge; compact CSS keeps a new notice to one
       readable line in that deliberately narrow remainder. */
    const overlays = [
      $('music-controls'), $('map-finder'), $('map-filter-controls'),
      $('market-lens-controls'), map.querySelector('.map-key:not(.folded)')
    ];
    let overlay = null;
    for (const candidate of overlays) {
      if (candidate && !candidate.classList.contains('hidden') &&
          candidate.getClientRects().length) {
        overlay = candidate;
        break;
      }
    }
    const mapRect = map.getBoundingClientRect();
    if (!overlay) {
      const anchor = box.querySelector('.event-receipt-toast') || box.lastElementChild;
      if (!anchor) return;
      const bottom = parseFloat(window.getComputedStyle(box).bottom) || 10;
      const shift = mapRect.bottom - bottom - anchor.getBoundingClientRect().bottom;
      if (Math.abs(shift) > 0.25) box.style.transform = 'translateY(' + shift + 'px)';
      return;
    }
    const overlayRect = overlay.getBoundingClientRect();
    const top = Math.max(10, Math.ceil(overlayRect.bottom - mapRect.top + 6));
    box.classList.add('toast-rail-overlay');
    box.style.top = top + 'px';
    box.style.bottom = 'auto';
    box.style.maxHeight = Math.max(0, Math.floor(mapRect.height - top - 10)) + 'px';
  }
  UI.layoutMapToasts = function (immediate) {
    if (FB.mapOverlays) FB.mapOverlays.layoutChanged();
    if (toastLayoutFrame) window.cancelAnimationFrame(toastLayoutFrame);
    toastLayoutFrame = 0;
    if (immediate) {
      layoutMapToastsNow();
      return;
    }
    toastLayoutFrame = window.requestAnimationFrame(layoutMapToastsNow);
  };
  function removeToastElement(el) {
    if (!el || !el.parentNode) return;
    el.parentNode.removeChild(el);
    UI.layoutMapToasts(true);
  }

  UI.toast = function (text, params) {
    if (UI.suppressEventEffectToasts) return;
    const box = $('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = FB.T(text, params);
    el.title = FB.T('Dismiss');
    el.addEventListener('click', function () {
      removeToastElement(el);
    });
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    UI.layoutMapToasts(true);
    setTimeout(function () { removeToastElement(el); }, 6000);
  };
  UI.toastMessage = function (message, legacyText, options) {
    if (UI.suppressEventEffectToasts &&
        !(options && options.bypassSuppression)) return;
    if (FB.newsVisible && !FB.newsVisible(FB.state, {
      audience:options && options.audience, msg:message, t:legacyText
    })) return;
    const box = $('toasts');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.dataset.newsAudience = String(options && options.audience !== undefined
      ? options.audience : FB.newsAudience(FB.state, { msg:message, t:legacyText }));
    el.textContent = message ? FB.renderMessage(message, {
      state: FB.state,
      viewer: FB.state && FB.state.player ? FB.state.player.charId : null
    }) : (legacyText || '');
    el.title = FB.T('Dismiss');
    el.addEventListener('click', function () {
      removeToastElement(el);
    });
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    if (!(options && options.deferLayout)) UI.layoutMapToasts(true);
    setTimeout(function () { removeToastElement(el); }, 6000);
  };

  let fastForwardReceipt = null;
  const fastForwardNewsToasts = [];
  function deferFastForwardNewsToast(intent) {
    fastForwardNewsToasts.push({
      audience:intent.audience,
      message:intent.message || null,
      legacyText:intent.legacyText || null,
      bypassSuppression:!!intent.bypassSuppression
    });
    /* The live toast rail retains only five notices. Keep the same visible
       result without creating and removing DOM nodes inside the simulation
       burst. Durable Chronicle entries are already written by FB.news. */
    while (fastForwardNewsToasts.length > 5) {
      fastForwardNewsToasts.shift();
    }
  }
  function flushFastForwardNewsToasts() {
    const pending = fastForwardNewsToasts.splice(0,
      fastForwardNewsToasts.length);
    for (const intent of pending) {
      UI.toastMessage(intent.message, intent.legacyText, {
        bypassSuppression:!!intent.bypassSuppression,
        audience:intent.audience, deferLayout:true
      });
    }
    if (pending.length) UI.layoutMapToasts(true);
  }
  UI.eventReceiptToast = function (receipt) {
    if (FB.newsVisible && !FB.newsVisible(FB.state, { audience:1 })) return;
    /* Each autoresolved receipt is already durable in the Chronicle, and the
       toast replaces its predecessor. During a frame-sliced skip retain only
       that eventual final toast instead of rebuilding DOM between days. */
    if (FB.game && FB.game.fastForwarding) {
      fastForwardReceipt = receipt;
      return;
    }
    const box = $('toasts');
    if (!box || !receipt) return;
    const older = box.querySelector('.event-receipt-toast');
    if (older && older.parentNode) older.parentNode.removeChild(older);
    const context = {
      state:FB.state,
      viewer:FB.state && FB.state.player ? FB.state.player.charId : null
    };
    const title = FB.renderMessage(receipt.title, context);
    const option = FB.renderMessage(receipt.option, context);
    const outcome = receipt.outcome ? FB.renderMessage(receipt.outcome, context) : '';
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'toast event-receipt-toast';
    el.dataset.newsAudience = '1';
    el.title = FB.T(FB.game && FB.game.uiPrefs &&
      FB.game.uiPrefs.eventToastOpensChronicle
      ? 'Open Choices in the Chronicle' : 'Dismiss');
    let h = '<span class="event-receipt-headline">' + esc(outcome
      ? FB.T('{event} — {outcome}', { event:title, outcome:outcome })
      : FB.T('{event} — {choice}', { event:title, choice:option })) + '</span>';
    const impacts = (receipt.impacts || []).filter(function (record) {
      return !FB.eventImpactVisible || FB.eventImpactVisible(record);
    });
    const shown = Math.min(3, impacts.length);
    if (shown) {
      h += '<span class="event-impact-chips receipt">';
      for (let i = 0; i < shown; i++) {
        const record = impacts[i];
        let tone = 'neutral';
        if (record.lethal) tone = 'danger';
        else if (record.amount < 0 || record.action === 'remove' ||
            record.action === 'lose') tone = 'cost';
        else if (record.amount > 0 || record.action === 'add') tone = 'gain';
        h += FB.eventImpactChipTexts(FB.state, record, 'resolved').map(function (text) {
          return '<span class="event-impact-chip ' + tone + '">' + esc(text) + '</span>';
        }).join('');
      }
      if (impacts.length > shown) h += '<span class="event-impact-more">' +
        esc(FB.T('+{count} more', { count:impacts.length - shown })) + '</span>';
      h += '</span>';
    }
    el.innerHTML = h;
    el.addEventListener('click', function () {
      if (!FB.game || !FB.game.uiPrefs ||
          !FB.game.uiPrefs.eventToastOpensChronicle) {
        removeToastElement(el);
        return;
      }
      if (UI.eventsBusy && UI.eventsBusy()) return;
      if (UI.showTab) UI.showTab('log');
      if (UI.setChronicleFilter) UI.setChronicleFilter('choices');
      removeToastElement(el);
    });
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    UI.layoutMapToasts(true);
    setTimeout(function () { removeToastElement(el); }, 6000);
  };

  /* ================= coachmarks (lessons that point) =================
     A beginner lesson shows as a coachmark: a tooltip anchored to the button
     or area it teaches, with that target lit up, staying open until the
     player acknowledges it — the corner toasts faded before a lesson could
     sink in. Using the lit control learns and closes a one-step tip, while
     Got it dismisses it and Stop tips opts out in place. touchAlso can widen
     that interaction to an already-open pane. While an event or dialog holds
     the screen the lesson waits its turn (pumped by UI.refresh and the modal
     close path), and one coachmark shows at a time; later ones queue behind it. */
  let coachQueue = [];
  let coachEl = null;
  let coachLit = null;
  let coachNext = null;    // the Next button while its lesson is up
  let coachTouch = null;   // the lit control still awaiting its touch
  let coachTouchAlso = null; // a second control whose use also counts (touchAlso)
  let coachItem = null;    // the lesson on screen, with its flags
  let coachDripIdx = null; // its place in DRIP_TIPS, when it is one
  let coachFirstItem = null;    // the map lesson — the tour's first stop (-1)
  let coachLastTourIdx = null;  // the tour position most recently shown
  let tipPending = {};     // first-time tips queued or visible, not yet learned

  function coachTelemetry(name, item, extra) {
    if (!item || !item.hintId || !FB.trackTelemetry) return;
    const data = {
      hint_id:item.hintId,
      hint_kind:item.hintKind || 'guide'
    };
    // bounded context a lesson carries on all its events (a nudge's trigger)
    if (item.hintData) for (const key in item.hintData) data[key] = item.hintData[key];
    if (extra) for (const key in extra) data[key] = extra[key];
    FB.trackTelemetry(name, data);
  }

  function rememberFirstTimeTip(item) {
    if (!item || !item.tipId || !FB.game || !FB.game.uiPrefs) return;
    const prefs = FB.game.uiPrefs;
    if (!prefs.tipsSeen) prefs.tipsSeen = {};
    prefs.tipsSeen[item.tipId] = 1;
    delete tipPending[item.tipId];
    if (FB.game.saveUiPrefs) FB.game.saveUiPrefs();
  }

  function rememberSaveHint(item) {
    if (!item || !item.saveHintId || !FB.state || !FB.state.player) return;
    FB.state.player.flags = FB.state.player.flags || {};
    FB.state.player.flags['hint_' + item.saveHintId] = 1;
  }

  function releasePendingTip(item) {
    if (item && item.tipId) delete tipPending[item.tipId];
  }

  function runCoachFollowUp(followUp, usedControl) {
    if (followUp === 'first-deed' && UI.maybeFirstTimeFlowTip) {
      UI.maybeFirstTimeFlowTip();
    } else if (followUp === 'map-controls' && UI.maybeMapHomeTip) {
      UI.maybeMapHomeTip();
    } else if (followUp === 'map-home' && UI.maybeMapFiltersTip) {
      UI.maybeMapFiltersTip();
    } else if (followUp === 'map-filters' && UI.resumeFirstPlayerTip) {
      UI.resumeFirstPlayerTip();
    } else if (followUp === 'first-poach' && UI.resumePostFirstStepsTips) {
      UI.resumePostFirstStepsTips();
    } else if (followUp === 'serf-tenure' &&
        UI.resumePostFirstStepsTips) {
      UI.resumePostFirstStepsTips();
    } else if (followUp === 'family-guidance' && UI.maybeSelfTip) {
      UI.maybeSelfTip();
    } else if (followUp === 'area-self' && UI.resumePostFirstStepsTips) {
      if (!usedControl && SH.closeSelfDrawer) SH.closeSelfDrawer();
      UI.resumePostFirstStepsTips();
    } else if (followUp === 'area-kin' && UI.resumeFamilyLegacyTips) {
      UI.resumeFamilyLegacyTips();
    } else if (followUp === 'making-enterprise' &&
        UI.resumeMakingLivingTips) {
      UI.resumeMakingLivingTips();
    }
  }

  function acknowledgeCoachmark(action) {
    const item = coachItem;
    const followUp = item && (item.followUp || item.tipId);
    rememberSaveHint(item);
    rememberFirstTimeTip(item);
    coachTelemetry('hint-dismissed', item, { dismiss_action:action });
    dismissCoachmark();
    runCoachFollowUp(followUp);
  }

  function stopCoachmarkTips() {
    const item = coachItem;
    if (!item || !FB.game || !FB.game.uiPrefs) return;
    const firstTimeOnly = item.hintKind === 'first-time';
    if (firstTimeOnly) FB.game.uiPrefs.hideTips = true;
    else FB.game.uiPrefs.hideBeginnerHints = true;
    rememberFirstTimeTip(item);
    rememberSaveHint(item);
    const kept = [];
    for (const queued of coachQueue) {
      const remove = firstTimeOnly
        ? queued.hintKind === 'first-time'
        : !!queued.hintId;
      if (remove) releasePendingTip(queued);
      else kept.push(queued);
    }
    coachQueue = kept;
    if (FB.game.saveUiPrefs) FB.game.saveUiPrefs();
    coachTelemetry('tips-disabled', item, {
      disable_scope:firstTimeOnly ? 'first-time' : 'guide-hints',
      disable_source:'coachmark'
    });
    dismissCoachmark();
    if (!firstTimeOnly && FB.state && UI.refresh) UI.refresh();
  }

  function coachmarkBlocked(item) {
    const game = $('game');
    if (!game || game.classList.contains('hidden')) return true;
    if (UI.eventsBusy && UI.eventsBusy()) return true; // an event trumps all
    const ev = $('eventmodal');
    if (ev && !ev.classList.contains('hidden')) return true;
    const gm = $('genmodal');
    const gmOpen = gm && !gm.classList.contains('hidden');
    if (item && item.overModal) {
      // an over-sheet lesson only has a stage while the menu sheet is open
      return !(gmOpen && $('m-save'));
    }
    return gmOpen;
  }

  UI.coachmark = function (text, target, opts) {
    const item = { text:text, target:target };
    if (opts) for (const k in opts) item[k] = opts[k];
    coachQueue.push(item);
    UI.maybeShowCoachmark();
  };
  UI.coachmarkOpen = function () { return !!coachEl; };
  UI.maybeShowCoachmark = function () {
    // an over-sheet lesson whose menu sheet went away re-anchors to ☰
    if (coachEl && coachItem && coachItem.overModal && !$('m-save')) {
      const stray = coachItem;
      dismissCoachmark();
      coachQueue.unshift(baseCoachItem(stray));
    }
    // a menu lesson waiting behind the open menu sheet goes straight above
    // it (the sheet covers the whole screen on small layouts)
    const gm = $('genmodal');
    if (!coachEl && coachQueue.length && $('m-save') && gm &&
        !gm.classList.contains('hidden')) {
      const head = coachQueue[0];
      if (head.overTarget && !head.overModal) {
        coachQueue.shift();
        coachQueue.unshift(overCoachItem(head));
      }
    }
    if (coachEl || !coachQueue.length) return false;
    // a day open between two frames ends first: it may raise an event itself
    if (FB.game && FB.game.finishOpenDay) FB.game.finishOpenDay();
    if (coachEl || !coachQueue.length || coachmarkBlocked(coachQueue[0])) return false;
    // a lesson stills the days while it is read, so a running game cannot
    // bury it under a fresh event modal
    if (FB.game && !FB.game.paused && !FB.game.observe && FB.game.setPaused) {
      FB.game.setPaused(true);
    }
    showCoachmark(coachQueue.shift());
    return true;
  };

  /* the over-sheet presentation of a menu lesson: anchored at its own spot
     in the sheet with its over-sheet text, Next free (the touch already
     happened), closing the sheet behind it on small layouts when the tour
     walks on. baseText/baseTarget remember the ☰ presentation. */
  function overCoachItem(item) {
    return { text:(item.overText || item.text), target:item.overTarget,
      dripIdx:item.dripIdx, overTarget:item.overTarget,
      overText:item.overText || null, overModal:true, freeNext:true,
      closeMenuOnNext:true, baseText:item.text, baseTarget:item.target,
      noNext:item.noNext, hintId:item.hintId, hintKind:item.hintKind,
      tipId:item.tipId, shownTracked:item.shownTracked,
      interactedTracked:item.interactedTracked };
  }
  function baseCoachItem(item) { // back from the over-sheet presentation
    return { text:(item.baseText || item.text),
      target:(item.baseTarget || item.target), dripIdx:item.dripIdx,
      overTarget:item.overTarget, overText:item.overText || null,
      noNext:item.noNext, hintId:item.hintId, hintKind:item.hintKind,
      tipId:item.tipId, shownTracked:item.shownTracked,
      interactedTracked:item.interactedTracked };
  }
  UI.coachmarkReset = function () {
    releasePendingTip(coachItem);
    for (const item of coachQueue) releasePendingTip(item);
    coachQueue = [];
    coachFirstItem = null;
    coachLastTourIdx = null;
    dismissCoachmark();
  };

  function showCoachmark(item) {
    if (SH.hideTooltip) SH.hideTooltip();
    coachItem = item;
    coachDripIdx = (typeof item.dripIdx === 'number') ? item.dripIdx : null;
    if (coachDripIdx === -1) coachFirstItem = item; // the map lesson itself
    if (coachDripIdx !== null) coachLastTourIdx = coachDripIdx;
    if (!item.shownTracked) {
      item.shownTracked = true;
      coachTelemetry('hint-shown', item);
      if (item.hintKind === 'nudge' && FB.game && FB.game.noteNudgeShown) FB.game.noteNudgeShown();
    }
    /* A queued deed lesson may appear after Deeds was regrouped or its
       section collapsed; open the deed's current section before anchoring. */
    if (item.revealDeed && UI.revealDeedAction) {
      UI.revealDeedAction(item.revealDeed);
    }
    if (item.revealFocus && UI.revealFocusChoice) {
      UI.revealFocusChoice(item.revealFocus);
    }
    coachEl = document.createElement('div');
    coachEl.className = 'coachmark' + (item.overModal ? ' overmodal' : '');
    coachEl.setAttribute('role', 'status');
    const arrow = document.createElement('div');
    arrow.className = 'coachmark-arrow';
    const textEl = document.createElement('div');
    textEl.className = 'coachmark-text';
    textEl.textContent = coachDisplayText(item);
    const actions = document.createElement('div');
    actions.className = 'coachmark-actions';
    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'btn small coachmark-dismiss';
    dismiss.textContent = FB.T('Got it');
    dismiss.addEventListener('click', function () {
      acknowledgeCoachmark('got-it');
    });
    const hasNext = hasNextLesson();
    if (hasNext) actions.appendChild(dismiss); // bottom-left while paging
    if (item.hintId) {
      const stop = document.createElement('button');
      stop.type = 'button';
      stop.className = 'btn small coachmark-stop';
      stop.textContent = FB.T('Stop tips');
      stop.addEventListener('click', stopCoachmarkTips);
      actions.appendChild(stop);
    }
    // Back rewinds one tour stop — every lesson that has one shows it
    if (!item.noNext && coachTourItem(coachBackIdx())) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'btn small coachmark-back';
      back.textContent = FB.T('Back');
      back.addEventListener('click', rewindCoachmark);
      actions.appendChild(back);
    }
    // paging: the next orientation lesson, without waiting for its day
    if (hasNext) {
      coachNext = document.createElement('button');
      coachNext.type = 'button';
      coachNext.className = 'btn small coachmark-next';
      coachNext.textContent = FB.T('Next');
      coachNext.addEventListener('click', advanceCoachmark);
      actions.appendChild(coachNext); // bottom-right
    } else {
      actions.appendChild(dismiss); // the final lesson's one right-side Got it
    }
    coachEl.appendChild(arrow);
    coachEl.appendChild(textEl);
    coachEl.appendChild(actions);
    document.body.appendChild(coachEl);
    positionCoachmark(item.target);
    bindCoachTouch(item);
  }

  function bindCoachTouch(item) {
    // Next stays shut until the lit control has been touched — unless the
    // lesson is marked freeNext (nothing safe to touch, e.g. the pace of
    // days) or points at a zero-size corner with nothing to touch. A menu
    // lesson listens for its ☰ touch either way: the touch opens the sheet
    // the lesson re-presents above.
    const wantsTouch = !!item.hintId || (coachNext && !item.freeNext) ||
      (item.overTarget && !item.overModal);
    if (coachLit && wantsTouch) {
      const r = coachLit.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        if (coachNext && !item.freeNext && !item.interactedTracked) {
          coachNext.disabled = true;
          coachNext.title = FB.T('Try the highlighted control first');
        } else if (coachNext && item.interactedTracked) {
          coachNext.disabled = false;
          coachNext.removeAttribute('title');
        }
        coachTouch = coachLit;
        coachTouch.addEventListener('pointerdown', coachTouched, true);
        coachTouch.addEventListener('click', coachTouched, true);
        // a hover lesson (the top bar) counts the pointer moving over the
        // lit control as its touch — the breakdown it teaches shows on hover
        if (item.touchHover) {
          coachTouch.addEventListener('pointerenter', coachTouched, true);
        }
        // a lesson can name a second control whose use also counts: the
        // Deeds pane is already open, so scrolling (wheel) or tapping it is
        // the touch — the tab itself need not be tapped
        const also = item.touchAlso && document.querySelector(item.touchAlso);
        if (also) {
          coachTouchAlso = also;
          coachTouchAlso.addEventListener('pointerdown', coachTouched, true);
          coachTouchAlso.addEventListener('click', coachTouched, true);
          coachTouchAlso.addEventListener('wheel', coachTouched, true);
        }
      }
    }
  }

  /* Panel rebuilds, drawer navigation, and viewport changes can replace or
     hide a lesson's control. Refresh its wording, position, glow, and capture
     listeners together against the currently visible target. */
  UI.refreshCoachmarkTarget = function () {
    if (!coachEl || !coachItem) return false;
    clearCoachTouch();
    if (coachLit) coachLit.classList.remove('coachmark-lit');
    coachLit = null;
    if (coachItem.revealDeed || coachItem.revealFocus) {
      /* Regrouping Deeds moves the deed to another section and row, so
         re-anchor the card and arrow instead of only moving the glow. */
      const el = document.querySelector(coachItem.target);
      if (el && !coachTargetOnScreen(el)) el.scrollIntoView({ block:'center' });
    }
    coachEl.querySelector('.coachmark-text').textContent = coachDisplayText(coachItem);
    coachEl.classList.remove('noarrow', 'arrow-top', 'arrow-bottom',
      'arrow-left', 'arrow-right', 'over-map');
    coachEl.style.left = coachEl.style.top = coachEl.style.maxWidth = '';
    const arrow = coachEl.querySelector('.coachmark-arrow');
    if (arrow) arrow.style.left = arrow.style.top = '';
    positionCoachmark(coachItem.target);
    bindCoachTouch(coachItem);
    return !!coachLit;
  };

  /* the deed an on-screen lesson points at, so Deeds keeps its section open */
  UI.coachmarkDeedId = function () {
    return coachEl && coachItem && coachItem.revealDeed || null;
  };

  function hasNextLesson() {
    if (coachItem && coachItem.noNext) return false;
    if (tipsSilenced()) return false; // no paging into a silenced tour
    if (coachDripIdx !== null) return coachDripIdx + 1 < DRIP_TIPS.length;
    return !!nextLessonTip();
  }

  /* the tour position this lesson goes Back to: the previous drip lesson, or
     the tour's current stop for a lesson outside the sequence (a contextual
     tip borrows the position). The map lesson (-1) has none. */
  function coachBackIdx() {
    if (coachDripIdx !== null) return coachDripIdx - 1;
    return coachLastTourIdx;
  }
  function coachTourItem(idx) {
    if (idx === null || idx < -1) return null;
    if (idx === -1) return coachFirstItem; // only if the map lesson showed
    if (idx >= DRIP_TIPS.length) return null;
    const tip = DRIP_TIPS[idx];
    return { text:tip.text, target:tip.target, dripIdx:idx,
      freeNext:tip.freeNext, overTarget:tip.overTarget,
      overText:tip.overText || null, touchAlso:tip.touchAlso || null,
      touchHover:tip.touchHover || null };
  }

  /* the lit control saw real use (capture, so taps on anything inside it
     count, and keyboard activation arrives via click): Next opens up. The
     listeners stay until the lesson closes — a menu lesson's follow-up needs
     the click after the pointerdown. */
  function coachTouched(ev) {
    /* Opening Self only reveals the route to Kin. Keep the Kin lesson
       unread until its own tab/panel is used, or the player acknowledges it. */
    if (coachItem && coachFamilyTarget(coachItem.target) && coachLit &&
        coachLit.id === 'tb-portrait') return;
    if (coachItem && !coachItem.interactedTracked) {
      coachItem.interactedTracked = true;
      rememberFirstTimeTip(coachItem);
      coachTelemetry('hint-interacted', coachItem, {
        interaction:'highlighted-control'
      });
      if (coachItem.hintKind === 'nudge' && FB.game && FB.game.noteNudgeUsed) FB.game.noteNudgeUsed();
    }
    if (coachNext) {
      coachNext.disabled = false;
      coachNext.removeAttribute('title');
    }
    /* A one-step lesson has been completed when its highlighted control is
       actually clicked. Retire it during capture, before the control's own
       handler, so time controls do not see an open coachmark and discard the
       very click the lesson asked for. Pointerdown still records touch
       immediately, but waits for click before retiring the lesson. */
    if (ev && ev.type === 'click' && coachItem && coachItem.noNext &&
        !coachItem.overTarget) {
      const usedItem = coachItem;
      const followUp = usedItem.followUp || usedItem.tipId;
      rememberFirstTimeTip(usedItem);
      rememberSaveHint(usedItem);
      coachTelemetry('hint-dismissed', usedItem, {
        dismiss_action:'highlighted-control'
      });
      dismissCoachmark();
      /* Let the highlighted control finish first. A follow-up may otherwise
         open or close the very panel that this click is still changing. */
      if (followUp) setTimeout(function () {
        runCoachFollowUp(followUp, true);
      }, 0);
    }
    // a menu lesson's touch opens the menu: re-present it above the sheet at
    // its own spot there (checked after the click handlers ran)
    if (coachItem && coachItem.overTarget && !coachItem.overModal) {
      const item = coachItem;
      setTimeout(function () {
        if (coachItem !== item || !$('m-save')) return;
        dismissCoachmark();
        UI.coachmark(item.text, '#btn-menu', {
          dripIdx:item.dripIdx, overTarget:item.overTarget,
          overText:item.overText || null
        }); // the queue converts it to its over-sheet presentation
      }, 0);
    }
  }
  function clearCoachTouch() {
    if (coachTouch) {
      coachTouch.removeEventListener('pointerdown', coachTouched, true);
      coachTouch.removeEventListener('click', coachTouched, true);
      coachTouch.removeEventListener('pointerenter', coachTouched, true);
      coachTouch = null;
    }
    if (coachTouchAlso) {
      coachTouchAlso.removeEventListener('pointerdown', coachTouched, true);
      coachTouchAlso.removeEventListener('click', coachTouched, true);
      coachTouchAlso.removeEventListener('wheel', coachTouched, true);
      coachTouchAlso = null;
    }
  }

  /* Next: close this lesson and open the following one on the spot — the next
     in line after a drip lesson, else the first unlearned one. A paged lesson
     goes through the usual maybeTip path, so the daily drip never re-teaches
     it. */
  function advanceCoachmark() {
    let tip = null, idx = null;
    if (coachDripIdx !== null && coachDripIdx + 1 < DRIP_TIPS.length) {
      idx = coachDripIdx + 1;
      tip = DRIP_TIPS[idx];
    } else {
      tip = nextLessonTip();
      idx = tip ? DRIP_TIPS.indexOf(tip) : null;
    }
    const item = coachItem;
    rememberFirstTimeTip(item);
    coachTelemetry('hint-dismissed', item, { dismiss_action:'next' });
    dismissCoachmark();
    // the Self/Kin drawer covers the whole screen on small layouts — but keep
    // it open when the next lesson lives inside it (Self → Kin), so the lit
    // tab there is exposed
    const nextInDrawer = !!(tip && tip.target &&
      tip.target.indexOf('#lefttabs') === 0);
    if (!nextInDrawer && SH.closeSelfDrawer) SH.closeSelfDrawer();
    // an over-sheet lesson closes the menu sheet behind it when the next
    // lesson lives outside it (an open sheet would just block that lesson);
    // menu lessons chain above the open sheet
    if (item && item.closeMenuOnNext && !(tip && tip.overTarget) &&
        UI.closeModal) {
      UI.closeModal();
    }
    if (tip) showDripTip(tip, idx);
  }

  /* Back: rewind one tour stop. A review showing — already recorded, so it
     goes straight up, untouched and unrecorded. Rewinding to a menu lesson
     reopens the sheet so the stop shows above it. */
  function rewindCoachmark() {
    const target = coachTourItem(coachBackIdx());
    if (!target) return;
    const item = coachItem;
    dismissCoachmark();
    const backInDrawer = target.target &&
      target.target.indexOf('#lefttabs') === 0;
    if (!backInDrawer && SH.closeSelfDrawer) SH.closeSelfDrawer();
    if (target.overTarget) {
      // a menu lesson's stage is the open sheet: bring it back up — closing
      // the sheet only hides it, so a stale m-save cannot speak for it
      const gm = $('genmodal');
      const sheetUp = !!(gm && !gm.classList.contains('hidden') && $('m-save'));
      if (!sheetUp && UI.showMenu) UI.showMenu();
    } else if (item && item.overModal && UI.closeModal) {
      UI.closeModal(); // rewinding out of the sheet to a lesson it would block
    }
    UI.coachmark(target.text, target.target, {
      dripIdx:target.dripIdx, freeNext:target.freeNext,
      overTarget:target.overTarget, overText:target.overText || null,
      touchAlso:target.touchAlso || null,
      touchHover:target.touchHover || null
    });
  }

  function showDripTip(tip, idx) {
    if (UI.maybeTip(tip.id, tip.text, tip.target)) return; // records it
    // already taught → a review showing; silenced layers show nothing
    if (tipsSilenced()) return;
    UI.coachmark(tip.text, tip.target, {
      dripIdx:idx, freeNext:tip.freeNext, overTarget:tip.overTarget,
      overText:tip.overText || null, touchAlso:tip.touchAlso || null,
      touchHover:tip.touchHover || null
    });
  }

  /* Anchored under the target when it sits high on the screen, over it when
     it sits low; a huge area (the map) is pointed at near its top edge, and
     a missing or hidden target drops the arrow and rests by the toast
     corner instead. */
  function positionCoachmark(targetSel) {
    const target = coachTargetEl(targetSel);
    const rect = target ? target.getBoundingClientRect() : null;
    const vw = window.innerWidth, vh = window.innerHeight;
    if (!rect) {
      coachEl.classList.add('noarrow');
      return;
    }
    coachLit = target;
    target.classList.add('coachmark-lit');
    if (positionPanelCoachmark(target, rect, vw, vh)) return;
    const w = coachEl.offsetWidth, h = coachEl.offsetHeight;
    // only a truly tall area (the map) is pointed at near its top edge; a
    // full-width but short bar (the mobile time controls) gets the ordinary
    // treatment, so the lesson sits above it pointing down, never over it
    const huge = rect.height > vh * 0.45;
    const ax = rect.left + rect.width / 2;
    const below = huge || rect.top + rect.height / 2 < vh * 0.45;
    const ay = huge ? rect.top + 56 : (below ? rect.bottom : rect.top);
    const left = Math.max(8, Math.min(Math.round(ax - w / 2), vw - w - 8));
    const top = Math.max(8,
      Math.min(Math.round(below ? ay + 12 : ay - h - 12), vh - h - 8));
    coachEl.style.left = left + 'px';
    coachEl.style.top = top + 'px';
    coachEl.classList.add(below ? 'arrow-top' : 'arrow-bottom');
    const arrow = coachEl.querySelector('.coachmark-arrow');
    arrow.style.left = Math.max(14, Math.min(Math.round(ax - left), w - 14)) + 'px';
  }

  /* A panel lesson should read against the quiet map, not stack another
     parchment card over dense panel copy. Place the coachmark inside the
     visible map and point back toward whichever panel owns the target. A
     full-screen mobile drawer overlaps the map, so it deliberately falls
     through to the ordinary anchored placement. */
  function positionPanelCoachmark(target, rect, vw, vh) {
    const panel = target.closest && target.closest('#left, #side');
    const map = $('mapwrap');
    if (!panel || !map) return false;
    const mapRect = map.getBoundingClientRect();
    const overlapW = Math.max(0,
      Math.min(mapRect.right, panel.getBoundingClientRect().right) -
      Math.max(mapRect.left, panel.getBoundingClientRect().left));
    const overlapH = Math.max(0,
      Math.min(mapRect.bottom, panel.getBoundingClientRect().bottom) -
      Math.max(mapRect.top, panel.getBoundingClientRect().top));
    if (overlapW > 8 && overlapH > 8) return false;

    const mapLeft = Math.max(8, Math.round(mapRect.left + 10));
    const mapRight = Math.min(vw - 8, Math.round(mapRect.right - 10));
    const mapTop = Math.max(8, Math.round(mapRect.top + 10));
    const mapBottom = Math.min(vh - 8, Math.round(mapRect.bottom - 10));
    const mapWidth = mapRight - mapLeft;
    if (mapWidth < 180) return false;
    coachEl.style.maxWidth = Math.min(300, mapWidth) + 'px';
    const w = coachEl.offsetWidth, h = coachEl.offsetHeight;
    if (mapBottom - mapTop < h) return false;

    const tx = rect.left + rect.width / 2;
    const ty = rect.top + rect.height / 2;
    let left, top, direction;
    if (rect.right <= mapRect.left + 2) {
      direction = 'left';
      left = mapLeft;
      top = Math.max(mapTop,
        Math.min(Math.round(ty - h / 2), mapBottom - h));
    } else if (rect.left >= mapRect.right - 2) {
      direction = 'right';
      left = mapRight - w;
      top = Math.max(mapTop,
        Math.min(Math.round(ty - h / 2), mapBottom - h));
    } else if (rect.top >= mapRect.bottom - 2) {
      direction = 'bottom';
      left = Math.max(mapLeft,
        Math.min(Math.round(tx - w / 2), mapRight - w));
      top = mapBottom - h;
    } else if (rect.bottom <= mapRect.top + 2) {
      direction = 'top';
      left = Math.max(mapLeft,
        Math.min(Math.round(tx - w / 2), mapRight - w));
      top = mapTop;
    } else {
      return false;
    }

    coachEl.style.left = left + 'px';
    coachEl.style.top = top + 'px';
    coachEl.classList.add('arrow-' + direction, 'over-map');
    const arrow = coachEl.querySelector('.coachmark-arrow');
    if (direction === 'left' || direction === 'right') {
      arrow.style.top = Math.max(14,
        Math.min(Math.round(ty - top), h - 14)) + 'px';
    } else {
      arrow.style.left = Math.max(14,
        Math.min(Math.round(tx - left), w - 14)) + 'px';
    }
    return true;
  }

  /* On small layouts the Self/Kin tabs sit in a drawer that a portrait tap
     exposes; when a lesson's target is off the screen that way, point at the
     control that reveals it instead. */
  const COACH_ALT_TARGETS = {
    '#lefttabs .tab[data-tab="char"]':'#tb-portrait',
    '#lefttabs .tab[data-tab="family"]':'#tb-portrait',
    '#tab-char':'#lefttabs .tab[data-tab="char"]',
    '#tab-family':'#lefttabs .tab[data-tab="family"]'
  };
  function coachFamilyTarget(target) {
    return target === '#tab-family' ||
      target === '#lefttabs .tab[data-tab="family"]';
  }
  function coachDisplayText(item) {
    const target = coachTargetEl(item.target);
    if (item.tipId === 'area-self' && target && target.id === 'tb-portrait') {
      return FB.T('💡 Tap your portrait to open Self, where you can review your skills, traits, equipment, faith, and standing.');
    }
    if (coachFamilyTarget(item.target) && target && target.id === 'tb-portrait') {
      return FB.T('Tap your portrait, then choose Kin. {lesson}', {
        lesson:FB.T(item.text)
      });
    }
    return FB.T(item.text);
  }
  function coachTargetEl(targetSel) {
    if (typeof targetSel !== 'string') return null;
    const el = document.querySelector(targetSel);
    if (coachTargetOnScreen(el)) return el;
    const alt = COACH_ALT_TARGETS[targetSel];
    return alt ? coachTargetEl(alt) : null;
  }
  function coachTargetOnScreen(el) {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0 && r.top === 0 && r.left === 0) {
      return false; // display:none (e.g. the closed Self/Kin drawer)
    }
    return r.bottom >= 0 && r.top <= window.innerHeight &&
      r.right >= 0 && r.left <= window.innerWidth;
  }

  function dismissCoachmark() {
    clearCoachTouch();
    coachNext = null;
    coachItem = null;
    coachDripIdx = null;
    if (coachEl && coachEl.parentNode) coachEl.parentNode.removeChild(coachEl);
    coachEl = null;
    if (coachLit) {
      coachLit.classList.remove('coachmark-lit');
      coachLit = null;
    }
    // a queued lesson follows once the screen settles
    if (coachQueue.length) {
      setTimeout(function () { UI.maybeShowCoachmark(); }, 250);
    }
  }

  /* ================= beginner hints (each fires once per save) =================
     One-line, just-in-time lessons delivered at the moment they first matter.
     The whole layer goes quiet when Settings hides beginner hints, and every
     hint is a per-save flag so a life teaches each lesson exactly once. */
  UI.hintDue = function (id) {
    const s = FB.state;
    if (!s || !s.player || FB.game.observe) return false;
    if (FB.game.uiPrefs && FB.game.uiPrefs.hideBeginnerHints) return false;
    if (!s.player.flags) s.player.flags = {};
    if (s.player.flags['hint_' + id]) return false;
    s.player.flags['hint_' + id] = 1;
    return true;
  };
  UI.maybeHint = function (id, text, target, opts) {
    if (!UI.hintDue(id)) return false;
    const coachOpts = {
      hintId:id,
      hintKind:'guide',
      noNext:true
    };
    if (opts) for (const key in opts) coachOpts[key] = opts[key];
    UI.coachmark(text, target, coachOpts);
    return true;
  };
  UI.acknowledgeHint = function (id) {
    const s = FB.state;
    if (!s || !s.player) return false;
    s.player.flags = s.player.flags || {};
    s.player.flags['hint_' + id] = 1;
    coachQueue = coachQueue.filter(function (item) {
      return item.saveHintId !== id;
    });
    if (coachItem && coachItem.saveHintId === id) dismissCoachmark();
    return true;
  };

  /* ================= what-now nudges =================
     A young campaign that stalls gets one situational suggestion, shown as
     a coachmark on the control that acts on it. A stall is either time
     paused with no player input for a while on a clear screen, or a long run
     of days with no deed or focus chosen. The rules are data
     (FBDATA.stallNudges, docs/designs/guidance.md): the first whose
     conditions hold and whose target is usable now is shown. Each rule shows
     at most once per loaded campaign and only a few nudges show at all, with
     a gap between them. Everything here is presentation memory: nothing is
     saved and no seeded randomness is consumed. The layer is silent wherever
     first-time tips are (their switch, the guide-hints switch, an upgraded
     install). */
  const NUDGE_TICK_MS = 5000;
  const NUDGE_IDLE_MS = 45000;          // paused, clear screen, no input
  const NUDGE_DRIFT_DAYS = 180;         // days run with no deed or focus chosen
  const NUDGE_GAP_MS = 120000;          // visible time between two nudges
  const NUDGE_MAX = 3;                  // per loaded campaign
  const NUDGE_CAMPAIGN_DAYS = 720;      // only in a campaign's first two years
  let nudgeMemo = null;
  function nudgeMemoFor(s) {
    if (!nudgeMemo || nudgeMemo.state !== s) {
      nudgeMemo = { state:s, shown:{}, count:0, idleMs:0,
        sinceMs:NUDGE_GAP_MS, actTurn:s.turn, hadInput:false };
    }
    return nudgeMemo;
  }
  /* The player's own pointer or key input restarts the idle count. Nudges
     wait for the first such input in a loaded campaign, so a page driven
     only by script never gets one. */
  function noteNudgeInput() {
    if (!FB.state || !FB.state.player) return;
    const memo = nudgeMemoFor(FB.state);
    memo.idleMs = 0;
    memo.hadInput = true;
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (type) {
    document.addEventListener(type, noteNudgeInput, { capture:true, passive:true });
  });
  /* A deed run or focus chosen (FB.game.noteDeedUse) restarts the drift count. */
  UI.noteDeedActivity = function () {
    const s = FB.state;
    if (s && nudgeMemo && nudgeMemo.state === s) nudgeMemo.actTurn = s.turn;
  };

  /* Telemetry names a rule by its id only when the id is a short plain
     slug, so modded rules cannot send free text. */
  function nudgeTelemetryId(id) {
    return /^[a-z0-9_]{1,40}$/.test(id) ? id : 'unlisted_rule';
  }
  /* Where a rule's target is, if it is usable now; null otherwise. */
  function nudgeTarget(s, rule) {
    if (rule.deed) {
      const status = FB.instantStatus(s, rule.deed, { deferPreview:true });
      if (!status.shown || !status.can) return null;
      return { target:'#tab-actions [data-action-id="' + rule.deed + '"]', revealDeed:rule.deed };
    }
    if (rule.focus) {
      if (s.player.focus === rule.focus || !FB.focusStatus(s, rule.focus).can) return null;
      return { target:'#tab-actions [data-focus-id="' + rule.focus + '"]', revealFocus:rule.focus };
    }
    if (Array.isArray(rule.goal)) {
      const line = $('goal-line');
      const kind = UI.currentGoalKind ? UI.currentGoalKind(s) : 'none';
      if (!line || line.hidden || rule.goal.indexOf(kind) < 0) return null;
      return { target:'#goal-line' };
    }
    if (rule.play) return FB.game.paused ? { target:'#btn-endturn' } : null;
    return null;
  }
  /* The first rule that applies to this stall, with its target. */
  UI.stallNudgeFor = function (s, stall) {
    const memo = nudgeMemoFor(s);
    for (const rule of FBDATA.stallNudges || []) {
      if (!rule || typeof rule.id !== 'string' || memo.shown[rule.id]) continue;
      if (rule.stall && rule.stall !== stall) continue;
      let found = null;
      try {
        if (rule.when && !FB.checkTrigger(s, rule.when)) continue;
        found = nudgeTarget(s, rule);
      } catch (e) {
        continue; // a malformed modded rule never stops the game
      }
      if (found) return { rule:rule, place:found };
    }
    return null;
  };
  UI.showStallNudge = function (stall) {
    const s = FB.state;
    if (!s || !s.player) return false;
    const pick = UI.stallNudgeFor(s, stall);
    if (!pick) return false;
    const memo = nudgeMemoFor(s);
    const rule = pick.rule, id = nudgeTelemetryId(rule.id);
    memo.shown[rule.id] = 1;
    memo.count++;
    memo.sinceMs = 0;
    memo.idleMs = 0;
    memo.actTurn = s.turn;
    UI.coachmark(FB.dataText(s, s.player.charId, 'stallNudge', rule.id, rule, 'text', {}),
      pick.place.target, {
        hintId:'nudge-' + id, hintKind:'nudge', noNext:true,
        revealDeed:pick.place.revealDeed || null,
        revealFocus:pick.place.revealFocus || null,
        hintData:{ nudge_id:id, nudge_trigger:stall },
        nudgeId:rule.id
      });
    return true;
  };
  /* The current stall, if any, after one more tick of visible time. */
  function stallAfterTick(s, memo) {
    const G = FB.game;
    if (!memo.hadInput || tipsSilenced() || s.player.dead || s.player.travel ||
        G.pickMode || G.fastForwarding ||
        !(s.turn < NUDGE_CAMPAIGN_DAYS) || memo.count >= NUDGE_MAX ||
        coachEl || coachQueue.length || coachmarkBlocked(null)) {
      memo.idleMs = 0;
      return null;
    }
    if (G.paused) {
      memo.idleMs += NUDGE_TICK_MS;
      if (memo.idleMs < NUDGE_IDLE_MS) return null;
      return memo.sinceMs >= NUDGE_GAP_MS ? 'paused' : null;
    }
    memo.idleMs = 0;
    if (s.turn - memo.actTurn < NUDGE_DRIFT_DAYS) return null;
    return memo.sinceMs >= NUDGE_GAP_MS ? 'drift' : null;
  }
  UI.stallNudgeTick = function () {
    const s = FB.state;
    if (!s || !s.player || document.hidden || !FB.game || FB.game.observe) return false;
    const memo = nudgeMemoFor(s);
    memo.sinceMs += NUDGE_TICK_MS;
    const stall = stallAfterTick(s, memo);
    if (!stall) return false;
    if (UI.showStallNudge(stall)) return true;
    // nothing applies now: look again only after another full stall
    memo.idleMs = 0;
    memo.actTurn = s.turn;
    return false;
  };
  setInterval(function () { UI.stallNudgeTick(); }, NUDGE_TICK_MS);

  /* The Deeds review that leads a bound player toward freedom: the
     colonate's estate review, else the serf's station review. Shared by
     the lessons and the goal line. */
  SH.freedomReviewDeedId = function (s) {
    return FB.colonateTenure(s) ? FB.colonateReviewDeed().id : 'review_serf_tenure';
  };

  UI.maybeSerfTenureTip = function () {
    const s = FB.state;
    const onboarding = s && FB.serfOnboardingState
      ? FB.serfOnboardingState(s) : null;
    if (!onboarding || !onboarding.active || !onboarding.tutorial ||
        !onboarding.firstStepsDone || onboarding.rankRealmSeen ||
        (FB.game.uiPrefs && FB.game.uiPrefs.hideBeginnerHints)) return false;
    if ((coachItem && coachItem.saveHintId === 'serf_tenure') ||
        coachQueue.some(function (item) {
          return item.saveHintId === 'serf_tenure';
        })) return false;
    const tenureDeed = SH.freedomReviewDeedId(s);
    const exposed = UI.revealDeedAction &&
      UI.revealDeedAction(tenureDeed);
    UI.coachmark(FB.colonateTenure(s) ? FB.T(
      'Review estate & freedom shows your possessor, dues and routes to release.') : FB.T(
      'Rank & Realm contains your station, home, lord, and routes to freedom.'),
      exposed
        ? '#tab-actions [data-action-id="' + tenureDeed + '"]'
        : '#sidetabs .tab[data-tab="actions"]', {
        hintId:'serf-tenure', hintKind:'guide', noNext:true,
        saveHintId:'serf_tenure', followUp:'serf-tenure',
        revealDeed:exposed ? tenureDeed : null
      });
    return true;
  };

  /* ================= first-time player tips =================
     Start at an available deed (Go into town when it is usable, otherwise
     the Deeds tab), then the Daily Focus and Play, and defer the map, Home,
     and filters tour until First steps is done. Low health is taught at the
     first real loss.
     The playable deed/time/event/hostile-deed loop, the new
     Family & legacy checklist, and Self. Other areas
     teach themselves only when the player deliberately opens them. A tip is
     recorded in browser-local uiPrefs.tipsSeen only after its coachmark is
     dismissed or its highlighted control is used, never merely when queued.
     The layer falls silent under its own Settings switch (hideTips), under the
     wider guide-hints switch (hideBeginnerHints), or when an existing save
     grandfathered this browser profile out (tipsGrandfathered). */
  const DRIP_TIPS = [
    { id:'area-self', tab:'char',
      target:'#lefttabs .tab[data-tab="char"]', noNext:true,
      text:'💡 Self shows your character’s skills, traits, equipment, faith, and standing.' },
    { id:'area-kin', tab:'family', target:'#tab-family', noNext:true,
      text:'💡 Kin is your household and dynasty. Tap a relative to see their life and guide a child’s education.' },
    { id:'area-land', tab:'prov', target:'#tab-prov', noNext:true,
      text:'💡 Land looks closely at the selected county: its settlements, holdings, population, and opportunities.' },
    { id:'area-network', tab:'network', target:'#tab-network', noNext:true,
      text:'💡 Network gathers the ties around your house: connections, retainers, guilds, courts, and what each tie does.' },
    { id:'area-chronicle', tab:'log', target:'#tab-log', noNext:true,
      text:'💡 The Chronicle remembers the story: every piece of news and every choice you make.' }
  ];

  /* the gates under which any first-time tip may fire at all */
  function tipsSilenced() {
    const s = FB.state;
    if (!s || !s.player || FB.game.observe) return true;
    const prefs = FB.game.uiPrefs;
    if (!prefs || prefs.hideTips || prefs.hideBeginnerHints ||
        prefs.tipsGrandfathered) return true;
    return false;
  }
  /* the next unlearned orientation lesson, looked up without consuming it */
  function nextLessonTip() {
    if (tipsSilenced()) return null;
    const seen = FB.game.uiPrefs.tipsSeen || {};
    for (const tip of DRIP_TIPS) {
      if (!seen[tip.id]) return tip;
    }
    return null;
  }
  UI.tipDue = function (id) {
    if (tipsSilenced()) return false;
    const prefs = FB.game.uiPrefs;
    return !(prefs.tipsSeen && prefs.tipsSeen[id]) && !tipPending[id];
  };
  function dripEntryById(id) {
    for (let i = 0; i < DRIP_TIPS.length; i++) {
      if (DRIP_TIPS[i].id === id) return { tip:DRIP_TIPS[i], idx:i };
    }
    return null;
  }
  UI.maybeTip = function (id, text, target, opts) {
    if (!UI.tipDue(id)) return false;
    tipPending[id] = 1;
    const entry = dripEntryById(id);
    const coachOpts = {
      hintId:id,
      hintKind:'first-time',
      tipId:id,
      noNext:true
    };
    if (entry) {
      coachOpts.dripIdx = entry.idx;
      coachOpts.freeNext = entry.tip.freeNext;
      coachOpts.noNext = entry.tip.noNext;
      coachOpts.overTarget = entry.tip.overTarget;
      coachOpts.overText = entry.tip.overText || null;
      coachOpts.touchAlso = entry.tip.touchAlso || null;
      coachOpts.touchHover = entry.tip.touchHover || null;
    }
    if (opts) for (const key in opts) coachOpts[key] = opts[key];
    UI.coachmark(text, target, coachOpts);
    return true;
  };

  /* The time loop, taught after the first deed as one lesson on the
     Daily Focus row: choose the focus that repeats each day, then Play.
     It replaced a separate Play lesson (first-time-flow): a profile that
     learned that one is not taught again. Choosing any focus, the lit current
     one included, completes it; the gold dot on Play (updateTabNudges in
     ui_panels.js) and the goal line carry the Play half. */
  UI.maybeFirstTimeFlowTip = function () {
    const s = FB.state;
    if (!s || !s.player || s.player.travel || !FB.tutorialLife ||
        !FB.tutorialLife(s)) return false;
    const flags = s.player.flags || {};
    const seen = (FB.game.uiPrefs && FB.game.uiPrefs.tipsSeen) || {};
    if (flags.tut_focus || seen['first-time-flow']) return false;
    const id = s.player.focus;
    const status = id && FB.focusStatus ? FB.focusStatus(s, id) : null;
    const usable = !!(status && status.can);
    return UI.maybeTip('first-focus', flags.tut_unpause
      ? '💡 Now choose your Daily Focus: the work you repeat every day while time runs.'
      : '💡 Next, choose your Daily Focus: the work you repeat every day while time runs. Then press Play to let the days flow.',
      usable ? '#tab-actions [data-focus-id="' + id + '"]' :
        '#sidetabs .tab[data-tab="actions"]', {
        noNext:true, revealFocus:usable ? id : null
      });
  };

  /* The health lesson waits for the first real loss of health in a first
     life instead of opening the game with a warning about death. The top bar
     reports a drop of the shown value (noteShownHealth in ui_topbar.js); this teaches it
     once per install, beside the value that just fell. */
  UI.maybeHealthWarningTip = function () {
    const s = FB.state;
    if (!s || !s.player || s.player.dead || !FB.tutorialLife ||
        !FB.tutorialLife(s)) return false;
    const me = s.chars[s.player.charId];
    if (!me) return false;
    return UI.maybeTip('health-warning',
      FB.ageOf(me, s.date.year) >= 16
        ? '💡 Low health greatly increases your chance of dying. Use Rest and mend under Daily Focus in Deeds to recover health as days pass.'
        : '💡 Low health greatly increases your chance of dying. Keep an eye on your health as your story unfolds.',
      '#tb-health', { noNext:true });
  };

  /* `poach` remains the stable internal id for the Desperate measures deed. */
  function openingPoachDone(s) {
    const flags = (s && s.player && s.player.flags) || {};
    const cooldowns = (s && s.player && s.player.cooldowns) || {};
    return !!(s && s.player && !FB.station.isSerf(s.player, s)) || !!flags.tut_poach ||
      Object.prototype.hasOwnProperty.call(cooldowns, 'poach');
  }

  UI.maybePoachTip = function () {
    const s = FB.state;
    if (!s || openingPoachDone(s)) return false;
    const status = FB.instantStatus ? FB.instantStatus(s, 'poach') : null;
    if (!status || !status.shown || !status.can) return false;
    const exposed = UI.revealDeedAction && UI.revealDeedAction('poach');
    return UI.maybeTip('first-poach',
      '💡 Now try Desperate measures in Work & Wealth. Choose one illegal act, then weigh its possible gain against the risk of being caught.',
      exposed ? '#tab-actions [data-action-id="poach"]' :
        '#sidetabs .tab[data-tab="actions"]', {
        noNext:true, revealDeed:exposed ? 'poach' : null
      });
  };

  UI.maybeFamilyLegacyGuidanceTip = function () {
    const s = FB.state;
    const status = s && FB.tutorialStatus ? FB.tutorialStatus(s) : null;
    if (!status || status.track.id !== 'family_legacy' ||
        !UI.tipDue('family-guidance')) return false;
    const exposed = UI.revealTutorialGuidance && UI.revealTutorialGuidance();
    return UI.maybeTip('family-guidance',
      '💡 Back in Deeds, the guidance at the top now has Family & legacy tasks: meet your household in Kin, wed, and welcome a child.',
      exposed ? '#tutorial-guidance' :
        '#sidetabs .tab[data-tab="actions"]', { noNext:true });
  };

  UI.maybeSelfTip = function () {
    const entry = dripEntryById('area-self');
    const tip = entry && entry.tip;
    if (!tip) return false;
    return UI.maybeTip(tip.id, tip.text, tip.target, tip);
  };

  UI.maybeMapControlsTip = function () {
    return UI.maybeTip('map-controls',
      '💡 The map is yours to explore: drag to pan, scroll or pinch to zoom, and tap a province for details.',
      '#mapwrap', { noNext:true });
  };

  UI.maybeMapHomeTip = function () {
    return UI.maybeTip('map-home',
      '💡 Lost your place? Use Home to recenter the map on your home settlement or county.',
      '#btn-home', { noNext:true });
  };

  UI.maybeMapFiltersTip = function () {
    return UI.maybeTip('map-filters',
      '💡 Open Map filters (R on desktop) to show realms, de jure titles, wars, weather, resources or market prices, and to turn events and the weather overlay on or off.',
      '#btn-mapmode', { noNext:true });
  };

  UI.maybeFamilyMatchTip = function () {
    const s = FB.state;
    const status = s && FB.instantStatus
      ? FB.instantStatus(s, 'seek_match') : null;
    if (!status || !status.shown || !status.can) return false;
    const exposed = UI.revealDeedAction && UI.revealDeedAction('seek_match');
    return UI.maybeTip('family-match',
      '💡 In Life & Family, use Seek a match. Choose someone to pursue so you can begin a household and continue your family line.',
      exposed ? '#tab-actions [data-action-id="seek_match"]' :
        '#sidetabs .tab[data-tab="actions"]', {
        noNext:true, revealDeed:exposed ? 'seek_match' : null
      });
  };

  UI.maybeFamilyCourtshipTip = function () {
    const s = FB.state;
    const target = s && s.player && s.chars &&
      s.chars[s.player.courtingId];
    const days = target && FB.socialAttentionDaysToThreshold
      ? FB.socialAttentionDaysToThreshold(s, target, true) : null;
    let text = FB.T(
      '💡 Open Kin and tap the person under Courting. Give them personal attention until your Standing is high enough to propose.');
    if (days !== null && days > 0) {
      text = days === 1
        ? FB.T('💡 Open Kin and tap the person under Courting. Give them personal attention for about 1 day before you can propose marriage.')
        : FB.T('💡 Open Kin and tap the person under Courting. Give them personal attention for about {days} days before you can propose marriage.', {
          days:days
        });
    }
    return UI.maybeTip('family-courtship', text,
      '#lefttabs .tab[data-tab="family"]', { noNext:true });
  };

  UI.maybeFamilyProposalTip = function () {
    const s = FB.state;
    const status = s && FB.instantStatus
      ? FB.instantStatus(s, 'propose') : null;
    if (!status || !status.shown || !status.can) return false;
    const exposed = UI.revealDeedAction && UI.revealDeedAction('propose');
    const text = FB.T('💡 Your courtship is ready. In Life & Family, use Propose marriage to try to wed your match and secure your family’s future.');
    return UI.maybeTip('family-propose', text,
      exposed ? '#tab-actions [data-action-id="propose"]' :
        '#sidetabs .tab[data-tab="actions"]', {
        noNext:true, revealDeed:exposed ? 'propose' : null
      });
  };

  UI.maybeAdditionalMarriageTip = function () {
    const s = FB.state;
    const me = s && s.chars && s.chars[s.player.charId];
    if (!me || !FB.marriageDoctrine) return false;
    const doctrine = FB.marriageDoctrine(me.religion, s);
    const limits = doctrine && doctrine.spouseLimit;
    const limit = limits && Number(limits[me.sex === 'f' ? 'f' : 'm']);
    if (!isFinite(limit) || limit <= 1) return false;
    const text = FB.T(
      '💡 Your faith permits up to {count} spouses at once. Your first marriage completes this lesson; further marriages are optional.',
      { count:Math.floor(limit) });
    return UI.maybeTip('family-marriage-doctrine', text,
      '#lefttabs .tab[data-tab="family"]', { noNext:true });
  };

  UI.resumeFamilyLegacyTips = function () {
    if (tipsSilenced()) return false;
    const s = FB.state;
    if (!s || !s.player || !FB.tutorialLife || !FB.tutorialLife(s)) {
      return false;
    }
    const flags = s.player.flags || {};
    const seen = FB.game.uiPrefs.tipsSeen || {};
    if (!flags.tut_track_first_steps) return false;
    if (!seen['family-guidance']) return false;
    // Early Kin visits must not queue a family lesson between the map,
    // Home, and filters lessons when First steps completes.
    if (!seen['map-controls'] || !seen['map-home'] || !seen['map-filters'] ||
        !seen['area-self']) return false;
    if (flags.tut_family_established || flags.tut_track_family_legacy) {
      return false;
    }
    const me = s.chars && s.chars[s.player.charId];
    if (!flags.tut_kin_tab || !me) return false;
    const spouses = FB.spousesSnapshot
      ? FB.spousesSnapshot(s, me) : (me.spouseId ? [me.spouseId] : []);
    if (spouses.length) {
      return !seen['family-marriage-doctrine']
        ? UI.maybeAdditionalMarriageTip() : false;
    }
    if (!seen['area-kin']) {
      return UI.maybeTabTip ? UI.maybeTabTip('family') : false;
    }
    if (!flags.courting || !s.player.courtingId) {
      return !seen['family-match'] ? UI.maybeFamilyMatchTip() : false;
    }
    const proposal = FB.instantStatus
      ? FB.instantStatus(s, 'propose') : null;
    if (proposal && proposal.shown && proposal.can) {
      return !seen['family-propose'] ? UI.maybeFamilyProposalTip() : false;
    }
    return !seen['family-courtship']
      ? UI.maybeFamilyCourtshipTip() : false;
  };

  UI.maybeMakingEnterpriseTip = function () {
    const exposed = UI.revealDeedAction && UI.revealDeedAction('livelihoods');
    return UI.maybeTip('making-enterprise',
      '💡 Next, open Work, training & enterprises in Deeds. Choose an enterprise catalogue for a household settlement to buy your first business.',
      exposed ? '#tab-actions [data-action-id="livelihoods"]' :
        '#sidetabs .tab[data-tab="actions"]', {
        noNext:true, revealDeed:exposed ? 'livelihoods' : null
      });
  };

  UI.maybeMakingLandTip = function () {
    const s = FB.state;
    const needsFreedom = s && s.player && FB.station.isSerf(s.player, s);
    const colony = s && FB.colonateTenure(s);
    const deed = needsFreedom ? SH.freedomReviewDeedId(s) : 'buy_land';
    const exposed = UI.revealDeedAction && UI.revealDeedAction(deed);
    const text = colony
      ? FB.T('Land comes after estate release. In Rank & Realm, open Review estate & freedom to arrange release; once free, Buy a plot of land appears in the same section.')
      : needsFreedom
      ? '💡 Land comes after freedom. In Rank & Realm, open Review station & freedom to arrange your release; once free, Buy a plot of land appears in the same section.'
      : '💡 In Rank & Realm, use Buy a plot of land to purchase your first plot. Plots held together in one settlement are more productive.';
    return UI.maybeTip('making-land', text,
      exposed ? '#tab-actions [data-action-id="' + deed + '"]' :
        '#sidetabs .tab[data-tab="actions"]', {
        noNext:true, revealDeed:exposed ? deed : null
      });
  };

  UI.resumeMakingLivingTips = function () {
    if (tipsSilenced()) return false;
    const s = FB.state;
    if (!s || !s.player || FB.station.isLanded(s.player, s) ||
        !FB.deeds.fits(s, 'livelihoods')) return false;
    const flags = s.player.flags || {};
    if (!flags.tut_track_family_legacy) return false;
    const seen = FB.game.uiPrefs.tipsSeen || {};
    if (!flags.tut_event || !openingPoachDone(s) ||
        !seen['area-self']) return false;
    if (!seen['map-controls'] || !seen['map-home'] || !seen['map-filters']) {
      return false;
    }
    if (!(s.player.enterprises || []).length) {
      return !seen['making-enterprise']
        ? UI.maybeMakingEnterpriseTip() : false;
    }
    // A household that keeps herds instead has no land to be sent to buy.
    if (!FB.landPlots(s).length && !seen['making-land'] && !FB.riseHerds.replacesPlots(s)) {
      return UI.maybeMakingLandTip();
    }
    return false;
  };

  UI.resumeMapTips = function () {
    if (tipsSilenced()) return false;
    const seen = FB.game.uiPrefs.tipsSeen || {};
    if (!seen['map-controls']) return UI.maybeMapControlsTip();
    if (!seen['map-home']) return UI.maybeMapHomeTip();
    if (!seen['map-filters']) return UI.maybeMapFiltersTip();
    return UI.resumeFirstPlayerTip();
  };

  UI.maybeTabTip = function (tab) {
    // A portrait tap on the way to Kin must not queue an unrelated Self lesson.
    if (tab === 'char' && coachItem && coachFamilyTarget(coachItem.target)) {
      return false;
    }
    if (tab === 'family' && FB.state && FB.state.player) {
      const flags = FB.state.player.flags || {};
      const me = FB.state.chars &&
        FB.state.chars[FB.state.player.charId];
      if (FB.tutorialLife && FB.tutorialLife(FB.state) &&
          !flags.tut_track_first_steps) return false;
      if (flags.tut_family_established ||
          (me && me.spouseId && !flags.tut_family_guidance_started &&
            !flags.tut_track_family_legacy)) return false;
    }
    if (tab === 'char') return UI.maybeSelfTip();
    for (const tip of DRIP_TIPS) {
      if (tip.tab === tab) {
        return UI.maybeTip(tip.id, tip.text, tip.target, tip);
      }
    }
    return false;
  };

  UI.resumeFirstPlayerTip = function () {
    const s = FB.state;
    if (!s || !s.player || !s.player.flags ||
        !FB.tutorialLife || !FB.tutorialLife(s)) return false;
    const flags = s.player.flags;
    if (!flags.tut_deed) {
      if (!UI.tipDue('first-deed')) return false;
      /* Going into town asks for a real choice (what to do there) and is
         lawful at every rank, so it suits a first deed. The first outing of
         a tutorial life opens straight on the home settlement's activities
         (UI.showSettlements), so the deed is one tap from its decision. */
      const status = FB.instantStatus ? FB.instantStatus(s, 'go_to_town') : null;
      const exposed = status && status.shown && status.can &&
        UI.revealDeedAction && UI.revealDeedAction('go_to_town');
      if (exposed) {
        const start = s.telemetry && FB.quickStartOf(s.telemetry.quickStart);
        return UI.maybeTip('first-deed', start && start.firstDeedTip ||
          '💡 Try Go into town as your first deed: choose what to do there, then press Play to see what happens next.',
          '#tab-actions [data-action-id="go_to_town"]', {
            noNext:true, revealDeed:'go_to_town'
          });
      }
      return UI.maybeTip('first-deed',
        '💡 Begin in Deeds below Daily Focus: open a category and choose one one-time deed. Focus repeats as days pass; a deed is a single action.',
        '#sidetabs .tab[data-tab="actions"]', {
          touchAlso:'#tab-actions', noNext:true
        });
    }
    // The time loop: choose a Daily Focus, then Play (its dot and the goal line).
    if (!flags.tut_focus && UI.tipDue('first-focus') &&
        UI.maybeFirstTimeFlowTip()) return true;
    if (!flags.tut_unpause) return false;
    /* The first event's result speaks for itself (its outcome sheet or
       toast), and the goal line names the next step, so no result lesson
       sits between the event and the map lessons that follow First steps. */
    if (flags.tut_track_first_steps) {
      return UI.resumePostFirstStepsTips();
    }
    return false;
  };

  UI.resumePostFirstStepsTips = function () {
    if (tipsSilenced()) return false;
    const s = FB.state;
    const flags = (s && s.player && s.player.flags) || {};
    const seen = FB.game.uiPrefs.tipsSeen || {};
    if (!flags.tut_track_first_steps) return false;
    if (!seen['map-controls'] || !seen['map-home'] || !seen['map-filters']) {
      return UI.resumeMapTips();
    }
    if (UI.maybeSerfTenureTip && UI.maybeSerfTenureTip()) return true;
    if (!openingPoachDone(s)) {
      return flags.tut_event ? UI.maybePoachTip() : false;
    }
    const status = FB.tutorialStatus ? FB.tutorialStatus(s) : null;
    if (!seen['family-guidance'] && status &&
        status.track.id === 'family_legacy') {
      return UI.maybeFamilyLegacyGuidanceTip();
    }
    if (!seen['area-self']) return UI.maybeSelfTip();
    if (status && status.track.id === 'family_legacy') {
      return UI.resumeFamilyLegacyTips ? UI.resumeFamilyLegacyTips() : false;
    }
    return UI.resumeMakingLivingTips ? UI.resumeMakingLivingTips() : false;
  };

  /* ================= map politics hookup ================= */
  /* Rebuilding the map base image is the priciest paint in the game, and one
     world tick can transfer several provinces — coalesce to a single rebuild
     on the next frame (before the render: rAF callbacks run in queue order). */
  let mapDirtyQueued = false;
  let mapDirtyDeferredForFastForward = false;
  let showWaitingTip = null; // set where the tooltips are wired
  UI.mapDirty = function () {
    if (FB.game && FB.game.fastForwarding) {
      mapDirtyDeferredForFastForward = true;
      return;
    }
    if (mapDirtyQueued) return;
    mapDirtyQueued = true;
    requestAnimationFrame(function () {
      mapDirtyQueued = false;
      if (FB.game && FB.game.fastForwarding) {
        mapDirtyDeferredForFastForward = true;
        return;
      }
      mapDirtyNow();
    });
  };
  UI.fastForwardFinished = function (options) {
    if (mapDirtyDeferredForFastForward) {
      mapDirtyDeferredForFastForward = false;
      UI.mapDirty();
    }
    if (UI.flushFastForwardRefresh) UI.flushFastForwardRefresh(options);
    else if (UI.refresh) UI.refresh(options);
    if (SH.refreshVisibleDeedStatuses) {
      SH.refreshVisibleDeedStatuses({ force:true });
    }
    if (FB.map && FB.map.flushFastForwardRender) {
      FB.map.flushFastForwardRender();
    } else if (FB.map && FB.map.request) FB.map.request();
    flushFastForwardNewsToasts();
    if (fastForwardReceipt) {
      const receipt = fastForwardReceipt;
      fastForwardReceipt = null;
      UI.eventReceiptToast(receipt);
    }
    if (showWaitingTip) showWaitingTip();
  };
  function mapDirtyNow() {
    const s = FB.state;
    if (!s || !FB.map.base) return;
    const caps = [];
    for (const id in s.realms) {
      const r = s.realms[id];
      if (r.alive && !r.liege) caps.push(r.capital); // sovereign capitals only
    }
    FB.map.setOwnerFns(
      function (pid) { return s.owner[pid]; },
      function (rid) {
        if (rid === 'player' && FB.map.focusColor) return FB.map.focusColor();
        return s.realms[rid] ? s.realms[rid].color : '#777777';
      },
      caps,
      function (pid) { return s.holder ? s.holder[pid] : s.owner[pid]; },
      function (rid) {
        return rid === 'player' && FB.map.focusOpacity
          ? FB.map.focusOpacity() : 1;
      }
    );
    FB.map.buildBase();
    SH.selectOnMap(FB.map.selected, SH.mapHighlightColorOf(FB.map.selected)); // realm highlight tracks conquests
    FB.map.request();
  }


  /* Section actions use the same letter grid as Deeds and Network. */
  const MODAL_ACTION_KEYS = 'qweasdzxc';
  function hintFor(n) {
    if (FB.isTouch || n < 0 || n >= 18) return '';
    return '<span class="keyhint">' + (n >= 9 ? '&#8679;' : '') +
      MODAL_ACTION_KEYS.charAt(n % 9).toUpperCase() + '</span>';
  }
  function modalShortcutControls(kind) {
    if (UI._gmNoHotkeys || $('gm-body').classList.contains('equipment-picker-open')) return [];
    const selector = kind === 'match'
      ? '.suitor-list [data-suitor], .match-candidate-card [data-match]'
      : kind === 'section'
      ? '[data-ui-section-hotkey], [data-governance-section]'
      : '[data-ui-action-hotkey], [data-interaction-action], [data-governance-action], ' +
        '[data-governance-institution], [data-governance-privileges], [data-governance-policies], #governance-justice, ' +
        '[data-ghw-council-move], [data-local-motion], [data-castellan-tenure], ' +
        '#match-local, #match-dynastic, #office-result-continue';
    return Array.prototype.filter.call($('gm-body').querySelectorAll(selector), function (node) {
      return !node.hidden && node.getClientRects().length > 0;
    });
  }
  function refreshModalShortcuts() {
    const hints = $('gm-body').querySelectorAll('.keyhint');
    for (let i = 0; i < hints.length; i++) hints[i].parentNode.removeChild(hints[i]);
    if (UI._gmNoHotkeys) return;
    ['section', 'action', 'match'].forEach(function (kind) {
      const controls = modalShortcutControls(kind), limit = kind === 'match' ? 4 : kind === 'section' ? 9 : 18;
      for (let i = 0; i < controls.length && i < limit; i++) {
        if (kind === 'match') controls[i].setAttribute('aria-keyshortcuts', String(i + 1));
        if (FB.isTouch) continue;
        const hint = kind !== 'action' ? '<span class="keyhint">' + (i + 1) + '</span>' : hintFor(i);
        const label = controls[i].querySelector('.interaction-action-label');
        (label || controls[i]).insertAdjacentHTML(label ? 'beforeend' : 'afterbegin', hint);
      }
    });
  }
  UI.refreshModalShortcuts = refreshModalShortcuts;
  UI.runModalShortcut = function (kind, index, run) {
    const controls = modalShortcutControls(kind);
    if (index < 0 || index >= (kind === 'match' ? 4 : kind === 'section' ? 9 : 18)) return false;
    const control = controls[index];
    if (!control) return false;
    if (run && !control.disabled) control.click();
    return true;
  };
  UI.hintFor = hintFor;

  /* ================= generic modal ================= */
  let genericNavSnapshot = null;
  let genericViewSerial = 0;
  let modalOpenTrigger = null;
  let modalPointerSnapshot = null;

  document.addEventListener('pointerdown', function () {
    modalPointerSnapshot = $('genmodal').classList.contains('hidden')
      ? null : genericNavSnapshot;
  }, true);
  document.addEventListener('click', function (event) {
    const gm = $('genmodal');
    // Map taps open sheets on pointerup. Their trailing click must not rename
    // a settlement or dismiss the newly opened sheet underneath the pointer.
    // Keyboard and programmatic activation do not belong to a pointer gesture.
    if (event.detail > 0 && !gm.classList.contains('hidden') &&
        gm.contains(event.target) && modalPointerSnapshot !== genericNavSnapshot) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  function eventControl(target) {
    let node = target;
    while (node && node !== document) {
      if (node.tagName === 'BUTTON' || node.tagName === 'A' ||
          node.tagName === 'INPUT' || node.tagName === 'SELECT' ||
          node.tagName === 'TEXTAREA' || node.hasAttribute('tabindex')) {
        return node;
      }
      node = node.parentNode;
    }
    return null;
  }

  document.addEventListener('click', function (event) {
    if (!$('genmodal').classList.contains('hidden')) return;
    const control = eventControl(event.target);
    if (!control) return;
    modalOpenTrigger = control;
    setTimeout(function () {
      if (modalOpenTrigger === control) modalOpenTrigger = null;
    }, 0);
  }, true);

  function setModalClasses(gm, value) {
    const previous = String(UI._gmModalClass || '').match(/\S+/g) || [];
    for (const token of previous) gm.classList.remove(token);
    const next = String(value || '').match(/\S+/g) || [];
    UI._gmModalClass = next.join(' ');
    for (const token of next) gm.classList.add(token);
  }

  function modalGuideConfig(guide) {
    if (!guide || !guide.entry) return null;
    return {
      id:guide.id || '', entry:String(guide.entry),
      label:guide.label || FB.T('Guide')
    };
  }

  function setModalGuide(guide) {
    const heading = $('gm-title').parentNode;
    const existing = heading.querySelector('.modal-guide-button');
    if (existing) heading.removeChild(existing);
    heading.classList.remove('has-modal-guide');
    if (!guide) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'modal-guide-button';
    if (guide.id) button.id = guide.id;
    button.setAttribute('aria-label', guide.label);
    button.title = guide.label;
    button.dataset.modalGuide = guide.entry;
    button.textContent = 'i';
    button.addEventListener('click', function () {
      if (UI.showGuideEntry) UI.showGuideEntry(guide.entry);
    });
    heading.classList.add('has-modal-guide');
    heading.appendChild(button);
  }

  function setModalTitleDetails(enabled) {
    const heading = $('gm-title').parentNode;
    const existing = heading.querySelector('.modal-title-actions');
    if (existing) heading.removeChild(existing);
    heading.classList.remove('settcard', 'has-modal-title-details');
    heading.removeAttribute('tabindex');
    heading.removeAttribute('aria-describedby');
    if (!enabled || !$('gm-title-details')) return;
    const actions = document.createElement('span');
    const button = document.createElement('button');
    actions.className = 'settcard-actions modal-title-actions';
    button.type = 'button';
    button.className = 'btn small settcard-info modal-title-info';
    const expanded = !$('gm-title-details').classList.contains('hidden');
    const label = expanded ? FB.T('Hide details') : FB.T('Details');
    button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    button.setAttribute('aria-controls', 'gm-title-details');
    button.setAttribute('aria-label', label);
    button.title = label;
    button.textContent = '?';
    actions.appendChild(button);
    heading.classList.add('settcard', 'has-modal-title-details');
    if (!eventChoiceUsesDisclosure()) {
      heading.tabIndex = 0;
      heading.setAttribute('aria-describedby', 'gm-title-details');
    }
    heading.appendChild(actions);
    bindCardInfoToggles(heading);
  }

  function captureModalView(view) {
    const body = $('gm-body');
    view.title = $('gm-title').textContent;
    view.body = document.createDocumentFragment();
    view.scrollTop = body.scrollTop;
    view.contentScroll = [];
    body.querySelectorAll('[data-modal-scroll]').forEach(function (scroller) {
      view.contentScroll.push({ node:scroller, top:scroller.scrollTop, left:scroller.scrollLeft });
    });
    view.dismiss = UI._gmDismiss;
    view.onDismiss = UI._gmOnDismiss;
    view.modalKey = UI._gmModalKey;
    view.modalTarget = UI._gmModalTarget;
    view.modalAction = UI._gmModalAction;
    view.historyBack = !!(genericNavSnapshot && genericNavSnapshot.historyBack);
    view.historyBackRender = genericNavSnapshot &&
      genericNavSnapshot.historyBackRender;
    view.previousView = genericNavSnapshot && genericNavSnapshot.previousView;
    view.returnFocus = UI._gmReturnFocus;
    view.returnAction = UI._gmReturnAction;
    view.modalClass = UI._gmModalClass || '';
    view.noFocus = !!(genericNavSnapshot && genericNavSnapshot.noFocus);
    view.token = genericNavSnapshot && genericNavSnapshot.token;
    view.guide = modalGuideConfig(genericNavSnapshot && genericNavSnapshot.guide);
    view.titleDetails = !!(genericNavSnapshot && genericNavSnapshot.titleDetails);
    view.mobilePanePosition = genericNavSnapshot &&
      genericNavSnapshot.mobilePanePosition;
    view.focus = document.activeElement && $('genmodal').contains(document.activeElement)
      ? document.activeElement : null;
    while (body.firstChild) view.body.appendChild(body.firstChild);
    view.titleNodes = document.createDocumentFragment();
    const title = $('gm-title');
    while (title.firstChild) view.titleNodes.appendChild(title.firstChild);
  }

  function restoreModalView(view) {
    const gm = $('genmodal');
    $('eventmodal').setAttribute('aria-hidden', 'true');
    const body = $('gm-body');
    while (body.firstChild) body.removeChild(body.firstChild);
    $('gm-title').textContent = view.title;
    if (view.titleNodes) {
      $('gm-title').textContent = '';
      $('gm-title').appendChild(view.titleNodes);
    }
    body.appendChild(view.body);
    setModalGuide(view.guide);
    setModalTitleDetails(view.titleDetails);
    setModalClasses(gm, view.modalClass);
    body.scrollTop = view.scrollTop || 0;
    UI._gmDismiss = view.dismiss;
    UI._gmOnDismiss = view.onDismiss;
    UI._gmModalKey = view.modalKey;
    UI._gmModalTarget = view.modalTarget;
    UI._gmModalAction = view.modalAction;
    UI._gmReturnFocus = view.returnFocus;
    UI._gmReturnAction = view.returnAction;
    genericNavSnapshot = {
      dismiss:view.dismiss,
      onDismiss:view.onDismiss,
      historyBack:view.historyBack,
      historyBackRender:view.historyBackRender,
      previousView:view.previousView,
      returnFocus:view.returnFocus,
      returnAction:view.returnAction,
      modalClass:view.modalClass,
      noFocus:view.noFocus,
      token:view.token,
      guide:modalGuideConfig(view.guide),
      titleDetails:view.titleDetails,
      mobilePanePosition:view.mobilePanePosition
    };
    gm.classList.remove('hidden');
    const restoredSnapshot = genericNavSnapshot;
    setTimeout(function () {
      if (gm.classList.contains('hidden') || genericNavSnapshot !== restoredSnapshot) return;
      if (view.focus && document.documentElement.contains(view.focus)) {
        view.focus.focus({ preventScroll:true });
      } else if (!view.noFocus) {
        focusFirstModalControl();
      } else {
        focusModalContainer();
      }
      // Layout and focus restoration must not move the originating list.
      body.scrollTop = view.scrollTop || 0;
      (view.contentScroll || []).forEach(function (scroll) {
        scroll.node.scrollTop = scroll.top;
        scroll.node.scrollLeft = scroll.left;
      });
    }, 0);
  }

  function renderModalParent(previous, render) {
    render();
    if (!genericNavSnapshot) return;
    // A refreshed parent inherits its own return path and layer identity,
    // rather than the confirmation being replaced by the renderer.
    genericNavSnapshot.previousView = previous.previousView;
    genericNavSnapshot.historyBackRender = previous.historyBackRender;
    genericNavSnapshot.historyBack = previous.historyBack;
    genericNavSnapshot.token = previous.token;
    const back = $('gm-body').querySelector('[data-modal-nav="back"]');
    if (back) back.disabled = !(previous.previousView || previous.historyBackRender || previous.historyBack);
  }

  function modalHistoryBack(fallback) {
    const layer = mobileNavLayers[mobileNavDepth];
    if (mobileNavReady && !mobileNavPendingBack && layer &&
      layer.kind === 'modal-view' && layer.visible) {
      mobileNavRequestBack();
      return;
    }
    if (genericNavSnapshot && genericNavSnapshot.previousView) {
      const previous = genericNavSnapshot.previousView;
      const render = genericNavSnapshot.historyBackRender;
      if (render) {
        const applying = mobileNavApplying;
        mobileNavApplying = true;
        try {
          renderModalParent(previous, render);
        } finally { mobileNavApplying = applying; }
      } else restoreModalView(previous);
      return;
    }
    if (typeof fallback === 'function') fallback();
    else UI.closeModal();
  }

  /* Keep legacy navigation nodes (and their caller-owned listeners), but give
     every sheet one navigation-only footer. Confirm/Apply/Continue stay in the
     body, even when an older builder authored them inside a footer. */
  function modalChainCanClose(view) {
    for (let current = view; current; current = current.previousView) {
      if (current.dismiss === false && !current.historyBack) return false;
    }
    return true;
  }

  function normalizeModalFooter(root, options) {
    if (!root) return;
    options = options || {};
    const candidates = root.querySelectorAll(
      'button[id$="-cancel"], button[id$="-close"], button[id$="-back"]');
    let back = null, close = null;
    const cancellations = [];
    for (const button of candidates) {
      const label = button.textContent.trim();
      const isBack = label === 'Back' || label === FB.T('Back') || /-back$/.test(button.id);
      if (isBack && !back) back = button;
      else if (!isBack && /-cancel$/.test(button.id)) cancellations.push(button);
      else if (!close) close = button;
    }
    // An explicitly authored Back without historyView is a legacy callback
    // route. historyView sheets require an actual parent or return renderer.
    const canBack = !!(options.hasBack || (back && !options.historyView));
    if (!back && canBack && cancellations.length) back = cancellations.shift();
    if (!close && cancellations.length) close = cancellations.shift();
    const authoredBack = !!back;
    function control(label, kind, button) {
      button = button || document.createElement('button');
      button.type = 'button';
      button.className = 'btn';
      button.removeAttribute('style');
      button.removeAttribute('aria-describedby');
      button.removeAttribute('aria-disabled');
      button.removeAttribute('title');
      button.textContent = FB.T(label);
      button.setAttribute('data-i18n', label);
      button.setAttribute('aria-label', FB.T(label));
      button.setAttribute('data-modal-nav', kind);
      return button;
    }
    back = control('Back', 'back', back);
    close = control('Close', 'close', close);
    back.disabled = !canBack;
    close.disabled = options.canClose === false;
    if (!authoredBack || (options.hasBack && !options.keepBackHandler)) {
      back.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!back.disabled) UI.backModal();
      }, true);
    }
    // Close must not invoke an old callback that merely opens the parent.
    close.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!close.disabled) UI.closeModalStack();
    }, true);
    const footer = document.createElement('div');
    footer.className = 'gm-footer modal-navigation';
    for (const button of [back, close]) {
      const parent = button.parentNode;
      footer.appendChild(button);
      if (parent && parent !== root && !parent.children.length &&
          !parent.textContent.trim()) parent.parentNode.removeChild(parent);
    }
    // Retain duplicate legacy IDs for builders that wire them after openModal.
    // They are inert and never introduce another visible navigation action.
    for (const button of candidates) {
      if (button === back || button === close) continue;
      button.classList.add('hidden');
      button.disabled = true;
    }
    const oldFooters = root.querySelectorAll('.gm-footer');
    for (const old of oldFooters) {
      old.classList.remove('gm-footer');
      old.removeAttribute('data-primary-first');
      if (old.tagName !== 'BUTTON') old.classList.add('modal-body-actions');
      if (!old.children.length && !old.textContent.trim()) old.parentNode.removeChild(old);
    }
    // Body actions use the same full-width treatment as the plot picker, also a
    // filled button that an older builder put straight into the sheet.
    const actions = Array.prototype.slice.call(root.querySelectorAll('.modal-body-actions > .btn'))
      .concat(Array.prototype.filter.call(root.children, function (node) {
        return node.classList.contains('btn') && node.classList.contains('primary');
      }));
    for (const action of actions) {
      if (!action.classList.contains('hidden')) {
        action.classList.remove('btn', 'primary');
        action.classList.add('actionbtn');
      }
    }
    root.appendChild(footer);
  }

  /* Whether a sheet control is wholly in view: inside the sheet's scroll
     regions and above its footer. */
  function modalControlInView(node) {
    const body = $('gm-body'), footer = body.querySelector('.gm-footer');
    const box = node.getBoundingClientRect(), view = body.getBoundingClientRect();
    const region = node.closest('[data-modal-scroll]');
    let top = Math.max(0, view.top), bottom = Math.min(window.innerHeight, view.bottom);
    if (region) {
      const inner = region.getBoundingClientRect();
      top = Math.max(top, inner.top);
      bottom = Math.min(bottom, inner.bottom);
    }
    if (footer && footer.offsetHeight && !footer.contains(node)) {
      bottom = Math.min(bottom, footer.getBoundingClientRect().top);
    }
    return box.top >= top - 1 && box.bottom <= bottom + 1;
  }

  /* Focuses the first enabled control the player can see. When that control
     lies outside the opening view the dialog takes the focus instead, so no
     focus ring sits behind the footer or below the fold. */
  function focusFirstModalControl() {
    const body = $('gm-body'), content = body.firstChild;
    const active = document.activeElement;
    setTimeout(function () {
      const gm = $('genmodal');
      if (gm.classList.contains('hidden') || body.firstChild !== content) return;
      // A sheet may explicitly restore its trigger after openModal returns.
      if (document.activeElement !== active && gm.contains(document.activeElement)) return;
      const b = Array.from($('gm-body').querySelectorAll(
        'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]'))
        // tabindex -1 marks the closed tabs of a strip: the open one takes the focus
        .find(function (node) { return node.getClientRects().length > 0 && node.tabIndex !== -1; });
      if (b && modalControlInView(b)) { b.focus({ preventScroll:true }); return; }
      gm.setAttribute('tabindex', '-1');
      gm.focus({ preventScroll:true });
    }, 0);
  }

  function focusModalContainer() {
    const content = $('gm-body').firstChild, active = document.activeElement;
    setTimeout(function () {
      const gm = $('genmodal');
      if (gm.classList.contains('hidden') || $('gm-body').firstChild !== content) return;
      if (document.activeElement !== active && gm.contains(document.activeElement)) return;
      gm.setAttribute('tabindex', '-1');
      gm.focus({ preventScroll:true });
    }, 0);
  }

  function reopenGenericModalRaw() {
    if (!genericNavSnapshot) return;
    UI._gmDismiss = genericNavSnapshot.dismiss;
    UI._gmOnDismiss = genericNavSnapshot.onDismiss;
    UI._gmNoHotkeys = genericNavSnapshot.noHotkeys;
    UI._gmReturnFocus = genericNavSnapshot.returnFocus;
    UI._gmReturnAction = genericNavSnapshot.returnAction;
    const gm = $('genmodal');
    $('eventmodal').setAttribute('aria-hidden', 'true');
    setModalClasses(gm, genericNavSnapshot.modalClass);
    gm.classList.remove('hidden');
    if (!genericNavSnapshot.noFocus) focusFirstModalControl();
    else focusModalContainer();
  }

  function closeEquipmentPickerRaw(equipmentPicker, restoreFocus) {
    if (!equipmentPicker) return;
    if (equipmentPicker.parentNode) equipmentPicker.parentNode.removeChild(equipmentPicker);
    $('gm-body').classList.remove('equipment-picker-open');
    const pickerBack = UI._equipPickerReturnFocus;
    UI._equipPickerReturnFocus = null;
    if (restoreFocus !== false && pickerBack &&
      document.documentElement.contains(pickerBack)) pickerBack.focus();
  }

  UI._gmModalKey = null;
  UI._gmModalTarget = null;
  UI._gmModalAction = null;

  function closeGenericModalRaw() {
    const onDismiss = UI._gmOnDismiss;
    const mobilePanePosition = genericNavSnapshot &&
      genericNavSnapshot.mobilePanePosition;
    $('genmodal').classList.add('hidden');
    UI._gmDismiss = true;
    $('eventmodal').removeAttribute('aria-hidden');
    UI._gmOnDismiss = null;
    UI._gmNoHotkeys = false;
    UI._gmModalKey = null;
    UI._gmModalTarget = null;
    UI._gmModalAction = null;
    const back = UI._gmReturnFocus;
    const actionId = UI._gmReturnAction;
    UI._gmReturnFocus = null;
    UI._gmReturnAction = null;
    if (onDismiss) onDismiss();
    if (mobilePanePosition && UI.restoreMobilePanePosition) {
      UI.restoreMobilePanePosition(mobilePanePosition);
    }
    const eventModal = $('eventmodal');
    if ($('genmodal').classList.contains('hidden') &&
        !eventModal.classList.contains('hidden')) {
      // A deed can open an event beneath its review sheet. Returning to the
      // background deed would put its focused tooltip over the waiting choice.
      if (SH.hideTooltip) SH.hideTooltip();
      const eventBack = back && eventModal.contains(back) ? back : eventModal;
      eventBack.focus({ preventScroll:true });
      return;
    }
    if (back && document.documentElement.contains(back)) {
      back.focus();
      return;
    }
    if (actionId) {
      const actions = document.querySelectorAll('[data-action-id]');
      for (const action of actions) {
        if (action.dataset.actionId === actionId) {
          action.focus();
          return;
        }
      }
    }
    if (FB.state && !$('game').classList.contains('hidden') &&
      $('eventmodal').classList.contains('hidden')) {
      // A settlement that lost its last building has left the Deeds list.
      const place = back && back.dataset && back.dataset.bldprov;
      const row = place && (document.querySelector('.bldprov[data-bldprov="' + place + '"]') ||
        document.querySelector('.bldprov'));
      (row && row.getClientRects().length ? row : $('btn-endturn')).focus();
    }
  }

  function openModal(title, bodyHtml, opts) {
    const gm = $('genmodal');
    const modalBody = $('gm-body');
    const previousLargeList = modalBody &&
      modalBody.querySelector('[data-large-list-surface]');
    if (previousLargeList) {
      saveLargeListScroll(
        previousLargeList.getAttribute('data-large-list-surface'));
    }
    if (modalBody) modalBody._largeListScrollSurface = null;
    const wasHidden = gm.classList.contains('hidden');
    const replacingView = !wasHidden && opts && opts.replaceView;
    const retainedNavigation = replacingView && genericNavSnapshot
      ? genericNavSnapshot : null;
    const mobilePanePosition = wasHidden && UI.captureMobilePanePosition
      ? UI.captureMobilePanePosition()
      : genericNavSnapshot && genericNavSnapshot.mobilePanePosition;
    let previousView = null;
    if (!wasHidden && !replacingView && opts && opts.historyView &&
      !mobileNavApplying) {
      mobileNavEnsure();
      previousView = {};
      captureModalView(previousView);
    }
    UI._gmDismiss = !(opts && opts.dismissable === false);
    UI._gmOnDismiss = opts && Object.prototype.hasOwnProperty.call(opts, 'onDismiss')
      ? (typeof opts.onDismiss === 'function' ? opts.onDismiss : null)
      : retainedNavigation && retainedNavigation.onDismiss || null;
    UI._gmNoHotkeys = !!(opts && opts.noHotkeys);
    UI._gmModalKey = (opts && opts.modalKey) || UI._gmModalKey || null;
    UI._gmModalTarget = (opts && opts.modalTarget) || UI._gmModalTarget || null;
    UI._gmModalAction = (opts && opts.modalAction) || UI._gmModalAction || UI._gmReturnAction || null;
    if (wasHidden) {
      const requestedReturnFocus = opts && opts.returnFocus;
      UI._gmReturnFocus = requestedReturnFocus &&
        document.documentElement.contains(requestedReturnFocus)
        ? requestedReturnFocus : modalOpenTrigger &&
        document.documentElement.contains(modalOpenTrigger)
        ? modalOpenTrigger : document.activeElement;
      UI._gmReturnAction = UI._gmReturnFocus && UI._gmReturnFocus.dataset
        ? UI._gmReturnFocus.dataset.actionId : null;
      modalOpenTrigger = null;
    }
    gm.classList.remove('hidden');
    /* per-dialog modifier class (e.g. the changelog's even-margin sheet) —
       drop the previous one before applying this dialog's */
    setModalClasses(gm, opts && opts.modalClass);
    $('eventmodal').setAttribute('aria-hidden', 'true');
    $('gm-title').textContent = FB.translateKnown(title);
    FB.localizeTree($('gm-title'));
    const guide = modalGuideConfig(opts && opts.guide);
    setModalGuide(guide);
    $('gm-body').classList.remove('equipment-picker-open');
    $('gm-body').innerHTML = opts && opts.titleDetailsHtml
      ? '<div class="settcard-details modal-title-details hidden" id="gm-title-details">' +
        opts.titleDetailsHtml + '</div>' + bodyHtml
      : bodyHtml;
    normalizeModalFooter($('gm-body'), {
      hasBack:!!(previousView || (retainedNavigation && retainedNavigation.previousView) ||
        (opts && (opts.historyBackRender || opts.historyBack))),
      historyView:!!(opts && opts.historyView),
      canClose:(UI._gmDismiss || !!(opts && opts.historyBack)) &&
        modalChainCanClose(previousView || retainedNavigation)
    });
    FB.localizeTree($('gm-body'));
    setModalTitleDetails(!!(opts && opts.titleDetailsHtml));
    bindCardInfoToggles($('gm-body'));
    /* reviewPersonHtml and foldHtml rows are painted here, so no review can open
       with blank portraits. A caller that paints again repeats nothing: each canvas keeps
       the key of the face it shows. */
    if (FB.state && $('gm-body').querySelector('.review-person canvas.pface, .fold-row canvas.pface')) {
      FB.paintFaces($('gm-body'), FB.state);
    }
    $('gm-body').scrollTop = 0; // a reused body keeps the last dialog's scroll
    refreshModalShortcuts();
    /* opts.noFocus: focus the dialog rather than a choice, so a stray
       Space/Enter cannot activate the first button (used where the choice
       must be deliberate) */
    if (!(opts && opts.noFocus)) {
      // preventScroll: focusing a long dialog's lone Close button must not
      // drag the view to the bottom (Changelog, How to Play)
      focusFirstModalControl();
    } else focusModalContainer();
    const currentViewToken = retainedNavigation
      ? retainedNavigation.token : ++genericViewSerial;
    genericNavSnapshot = {
      dismiss:retainedNavigation
        ? retainedNavigation.dismiss : UI._gmDismiss,
      onDismiss:UI._gmOnDismiss,
      noHotkeys:retainedNavigation
        ? retainedNavigation.noHotkeys : UI._gmNoHotkeys,
      historyBack:retainedNavigation
        ? retainedNavigation.historyBack : !!(opts && opts.historyBack),
      historyBackRender:retainedNavigation
        ? retainedNavigation.historyBackRender
        : (opts && opts.historyBackRender),
      previousView:retainedNavigation ? retainedNavigation.previousView : previousView,
      returnFocus:retainedNavigation
        ? retainedNavigation.returnFocus : UI._gmReturnFocus,
      returnAction:retainedNavigation
        ? retainedNavigation.returnAction : UI._gmReturnAction,
      modalClass:UI._gmModalClass,
      noFocus:!!(opts && opts.noFocus),
      token:currentViewToken,
      guide:guide,
      titleDetails:!!(opts && opts.titleDetailsHtml),
      mobilePanePosition:retainedNavigation
        ? retainedNavigation.mobilePanePosition : mobilePanePosition
    };
    if (previousView) {
      const currentView = {};
      const historyBackRender = opts.historyBackRender;
      mobileNavPush('modal-view',
        function () {
          captureModalView(currentView);
          if (historyBackRender) renderModalParent(previousView, historyBackRender);
          else restoreModalView(previousView);
        },
        function () {
          captureModalView(previousView);
          restoreModalView(currentView);
        },
        function () {
          return !$('genmodal').classList.contains('hidden') &&
            genericNavSnapshot && genericNavSnapshot.token === currentViewToken;
        },
        function () { return true; });
    } else if (wasHidden) {
      mobileNavPush('generic-modal', closeGenericModalRaw, reopenGenericModalRaw,
        function () { return !$('genmodal').classList.contains('hidden'); },
        function () {
          if (UI.genericOutcomeGuarded && UI.genericOutcomeGuarded()) return false;
          return UI._gmDismiss ||
            (genericNavSnapshot && genericNavSnapshot.historyBack);
        });
    }
    mobileNavSyncBackControls();
  }
  UI.openModal = openModal;
  UI._gmDismiss = true;
  UI._gmOnDismiss = null;

  function modalHotkeyClose(key, shift) {
    const gm = $('genmodal');
    if (!gm || gm.classList.contains('hidden')) return false;
    const normalized = String(key || '').toLocaleLowerCase();
    const keyCombo = (shift ? 'shift+' : '') + normalized;

    if (UI._gmModalKey && (UI._gmModalKey === keyCombo || (!shift && UI._gmModalKey === normalized))) {
      return true;
    }

    if (!shift && normalized === 'v' && $('ar-close')) {
      return true;
    }
    if (!shift && normalized === 'm' && ($('m-resume') || $('m-close'))) {
      return true;
    }

    if (!shift && FB.game && FB.game.uiPrefs && FB.game.uiPrefs.actionBindings) {
      const bindings = FB.game.uiPrefs.actionBindings;
      const boundTarget = bindings[normalized];
      if (boundTarget) {
        if (UI._gmModalTarget && boundTarget === UI._gmModalTarget) return true;
        if (UI._gmModalAction && boundTarget === 'action:' + UI._gmModalAction) return true;
        if (UI._gmReturnAction && boundTarget === 'action:' + UI._gmReturnAction) return true;
      }
    }

    return false;
  }
  UI.modalHotkeyClose = modalHotkeyClose;
  SH.modalHotkeyClose = modalHotkeyClose;

  UI.closeModal = function () {
    if (UI.genericOutcomeGuarded && UI.genericOutcomeGuarded()) return;
    const equipmentPicker = $('equip-picker-overlay');
    if (equipmentPicker) {
      closeEquipmentPickerRaw(equipmentPicker, true);
      mobileNavClosed('equipment-picker', false);
      return;
    }
    closeGenericModalRaw();
    mobileNavClosedAll('modal-view', true);
    mobileNavClosedAll('generic-modal', true);
    if ($('genmodal').classList.contains('hidden')) genericNavSnapshot = null;
    setTimeout(function () {
      if (UI.maybeShowCoachmark) UI.maybeShowCoachmark();
    }, 0);
  };
  UI.closeModalStack = function () {
    if (UI.genericOutcomeGuarded && UI.genericOutcomeGuarded()) return;
    if (!modalChainCanClose(genericNavSnapshot)) return;
    const picker = $('equip-picker-overlay');
    if (picker) {
      closeEquipmentPickerRaw(picker, false);
      mobileNavClosed('equipment-picker', true);
    }
    if (SH.travelPicker && UI.cancelTravelPicker) UI.cancelTravelPicker(true);
    if (UI.raidPickerOpen && UI.raidPickerOpen()) UI.closeRaidMapPicker(true);
    UI.closeModal();
    // A settled outcome can acknowledge itself on dismissal and redraw its
    // management sheet. Close that sheet too, but never skip a required choice.
    if (!$('genmodal').classList.contains('hidden') &&
        modalChainCanClose(genericNavSnapshot)) UI.closeModal();
  };
  UI.backModal = function () {
    if (UI.genericOutcomeGuarded && UI.genericOutcomeGuarded()) return;
    const historyBackRender = genericNavSnapshot &&
      genericNavSnapshot.historyBackRender;
    modalHistoryBack(historyBackRender || UI.closeModal);
  };

  /* ================= boot-time wiring ================= */
  function wireMobilePaneResizer() {
    const handle = $('mobile-pane-resizer');
    const main = $('main');
    const mapwrap = $('mapwrap');
    if (!handle || !main || !mapwrap) return;
    const snapOrder = ['panel', 'balanced', 'map'];
    let snap = SH.mobilePaneSnap || 'balanced';
    let drag = null;
    let suppressClickUntil = 0;

    function layoutActive() {
      return typeof window.matchMedia === 'function' &&
        window.matchMedia('(max-width: 820px) and (orientation: portrait)').matches;
    }

    function bounds() {
      const mainHeight = main.getBoundingClientRect().height;
      const maximum = Math.max(120, mainHeight - 180);
      const balanced = Math.min(maximum,
        Math.max(190, Math.min(260, mainHeight * 0.34)));
      return {
        main:mainHeight,
        panel:Math.min(120, maximum),
        balanced:balanced,
        map:Math.min(maximum, Math.max(balanced, mainHeight * 0.62))
      };
    }

    function stateName(state) {
      if (state === 'panel') return FB.T('Panel-first');
      if (state === 'map') return FB.T('Map-first');
      return FB.T('Balanced');
    }

    function setAccessibility(state, height, sizes) {
      const mapPercent = sizes.main
        ? Math.max(0, Math.min(100, Math.round(height / sizes.main * 100))) : 0;
      const valueText = state
        ? stateName(state)
        : FB.T('Map {map}% · Panels {panels}%', {
          map:mapPercent, panels:100 - mapPercent
        });
      handle.setAttribute('aria-valuenow', mapPercent);
      handle.setAttribute('aria-valuetext', valueText);
      const label = FB.T(
        'Resize map and panels. {state}. Drag or use the arrow keys.', {
          state:valueText
        });
      handle.setAttribute('aria-label', label);
      handle.title = label;
    }

    function setHeight(height, state, sizes) {
      const next = Math.max(sizes.panel, Math.min(sizes.map, height));
      main.style.setProperty('--mobile-map-height', Math.round(next) + 'px');
      document.body.classList.toggle('mobile-pane-map-compact', next < 186);
      // One rail of eight 44px HUD targets, seven 2px gaps and the rail insets.
      document.body.classList.toggle('mobile-pane-map-tall', next >= 370);
      handle.dataset.snap = state || 'custom';
      setAccessibility(state, next, sizes);
      if (UI.layoutMapToasts) UI.layoutMapToasts();
      return next;
    }

    function resizeMapAfterLayout() {
      window.requestAnimationFrame(function () {
        if (!FB.map || !FB.map.resize) return;
        FB.map.resize();
        FB.map.request();
      });
    }

    function applySnap(nextSnap) {
      if (snapOrder.indexOf(nextSnap) < 0) nextSnap = 'balanced';
      snap = nextSnap;
      SH.mobilePaneSnap = snap;
      /* UI.wire runs on the title screen, where #game (and therefore #main)
         is hidden. Do not turn that zero-height measurement into a 120 px
         Panel-first map while still labelling the state Balanced. showScreen
         asks us to measure again immediately after revealing the game. */
      if (!layoutActive() || main.getBoundingClientRect().height < 1) {
        main.style.removeProperty('--mobile-map-height');
        document.body.classList.remove('mobile-pane-map-compact');
        document.body.classList.remove('mobile-pane-map-tall');
        if (UI.layoutMapToasts) UI.layoutMapToasts();
        return;
      }
      const sizes = bounds();
      setHeight(sizes[snap], snap, sizes);
      resizeMapAfterLayout();
    }

    function cycleSnap() {
      const index = snapOrder.indexOf(snap);
      applySnap(snapOrder[(index + 1) % snapOrder.length]);
    }

    function nearestSnap(height, sizes) {
      let nearest = snapOrder[0];
      let distance = Infinity;
      for (const candidate of snapOrder) {
        const nextDistance = Math.abs(height - sizes[candidate]);
        if (nextDistance < distance) {
          nearest = candidate;
          distance = nextDistance;
        }
      }
      return nearest;
    }

    handle.addEventListener('pointerdown', function (event) {
      if (!layoutActive() || (event.button !== undefined && event.button !== 0)) return;
      const sizes = bounds();
      drag = {
        id:event.pointerId,
        startY:event.clientY,
        startHeight:mapwrap.getBoundingClientRect().height,
        currentHeight:mapwrap.getBoundingClientRect().height,
        sizes:sizes,
        moved:false
      };
      if (handle.setPointerCapture) handle.setPointerCapture(event.pointerId);
      handle.classList.add('is-dragging');
      document.body.classList.add('mobile-pane-dragging');
      handle.focus();
      event.preventDefault();
    });

    handle.addEventListener('pointermove', function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      const delta = event.clientY - drag.startY;
      if (Math.abs(delta) > 4) drag.moved = true;
      drag.currentHeight = setHeight(
        drag.startHeight + delta, null, drag.sizes);
      event.preventDefault();
    });

    function finishDrag(event) {
      if (!drag || event.pointerId !== drag.id) return;
      const completed = drag;
      drag = null;
      handle.classList.remove('is-dragging');
      document.body.classList.remove('mobile-pane-dragging');
      suppressClickUntil = Date.now() + 500;
      if (completed.moved || event.type === 'pointercancel') {
        applySnap(nearestSnap(completed.currentHeight, completed.sizes));
      } else {
        cycleSnap();
      }
      event.preventDefault();
    }
    handle.addEventListener('pointerup', finishDrag);
    handle.addEventListener('pointercancel', finishDrag);
    handle.addEventListener('click', function () {
      if (Date.now() < suppressClickUntil) return;
      cycleSnap();
    });
    handle.addEventListener('keydown', function (event) {
      let next = null;
      const index = snapOrder.indexOf(snap);
      if (event.key === 'ArrowUp') next = snapOrder[Math.max(0, index - 1)];
      else if (event.key === 'ArrowDown') {
        next = snapOrder[Math.min(snapOrder.length - 1, index + 1)];
      } else if (event.key === 'Home') next = 'panel';
      else if (event.key === 'End') next = 'map';
      else if (event.key === 'Enter' || event.key === ' ') {
        cycleSnap();
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (!next) return;
      applySnap(next);
      event.preventDefault();
      event.stopPropagation();
    });
    window.addEventListener('resize', function () {
      if (!drag) applySnap(snap);
    });
    UI.resizeMobilePanes = function () {
      if (!drag) applySnap(snap);
    };
    UI.captureMobilePanePosition = function () {
      if (!layoutActive() || main.getBoundingClientRect().height < 1) return null;
      return {
        height:mapwrap.getBoundingClientRect().height,
        snap:snap
      };
    };
    UI.restoreMobilePanePosition = function (position) {
      if (!position || !layoutActive() ||
          main.getBoundingClientRect().height < 1) return;
      const sizes = bounds();
      snap = snapOrder.indexOf(position.snap) >= 0
        ? position.snap : snap;
      SH.mobilePaneSnap = snap;
      setHeight(position.height, snap, sizes);
      resizeMapAfterLayout();
    };
    applySnap(snap);
  }

  UI.wire = function () {
    const titleCrest = $('titlecrest');
    if (titleCrest) {
      titleCrest.addEventListener('contextrestored', paintTitleCrest);
    }
    FB.fx.on(function (intent) {
      if (intent.kind !== 'toast') return;
      if (FB.game.observe && FB.game.obsQuiet) return;
      if (FB.newsVisible && !FB.newsVisible(FB.state, { audience:intent.audience, msg:intent.message, t:intent.legacyText })) return;
      if (FB.game && FB.game.fastForwarding) {
        deferFastForwardNewsToast(intent);
        return;
      }
      UI.toastMessage(intent.message, intent.legacyText, {
        bypassSuppression:!!intent.bypassSuppression, audience:intent.audience
      });
    });
    document.querySelectorAll('#sidetabs .tab[data-tab], #lefttabs .tab[data-tab]').forEach(function (t) {
      t.addEventListener('click', function (ev) {
        SH.setTab(t.dataset.tab, { reuse:true });
        /* A pointer click leaves the tab focused, and a focused button swallows
           Space/Enter as native activation — stealing the pause hotkey until
           focus moves elsewhere. Keyboard activation (detail 0) keeps focus. */
        if (ev.detail > 0) t.blur();
      });
    });
    // the topbar portrait opens your own sheet (a drawer on phones/tablets)
    $('tb-portrait').addEventListener('click', function () {
      if (FB.state) UI.showTab('char');
    });
    // index.html's 30x34 attributes are the no-JS layout fallback
    FB.sizeFaceCanvas($('tb-portrait'), 30, 34);
    $('btn-closeself').addEventListener('click', SH.closeSelfDrawer);
    wireMobilePaneResizer();
    window.addEventListener('resize', function () {
      window.requestAnimationFrame(function () { UI.refreshCoachmarkTarget(); });
    });
    window.addEventListener('popstate', mobileNavPop);
    if (!FB.isTouch) {
      const tabKeys = {
        char:'T', family:'G', actions:'B', prov:'Y', network:'N', log:'U'
      };
      document.querySelectorAll('#sidetabs .tab, #lefttabs .tab').forEach(
        function (tab) {
          const key = tabKeys[tab.dataset.tab];
          if (!key) return;
          const label = FB.T(tab.getAttribute('data-i18n') ||
            tab.textContent.trim());
          tab.classList.add('tab-keyed');
          tab.setAttribute('aria-label', label + ' (' + key + ')');
          tab.innerHTML = '<span class="tablabel">' + esc(label) + '</span>' +
            '<span class="keyhint tabkeyhint" aria-hidden="true">' + key +
            '</span>';
        });
    }
    $('btn-endturn').addEventListener('click', function () {
      const closedDrawer = SH.closeSelfDrawerForTimeControl &&
        SH.closeSelfDrawerForTimeControl();
      if (!UI.eventsBusy() && (!closedDrawer || FB.game.paused)) {
        FB.game.togglePause();
      }
    });
    $('btn-skip').addEventListener('click', function () {
      if (SH.closeSelfDrawerForTimeControl) {
        SH.closeSelfDrawerForTimeControl();
      }
      if (!UI.eventsBusy() && !FB.game.fastForwarding) {
        FB.game.setPaused(true);
        FB.game.skipAhead();
      }
    });
    $('btn-auto').addEventListener('click', function (event) {
      if (!UI.eventsBusy()) UI.showAutoResolve({
        /* Pointer users expect the global Space command immediately after
           closing this sheet. Return them to Play/Pause instead of leaving
           Automation focused, where Space would natively reopen it. */
        returnFocus:event.detail ? $('btn-endturn') : null
      });
    });
    $('btn-menu').addEventListener('click', UI.showMenu);
    $('btn-zoomin').addEventListener('click', function () { FB.map.glideIn(); });
    $('btn-zoomout').addEventListener('click', function () { FB.map.glideOut(); });
    $('btn-home').addEventListener('click', function () {
      FB.map.centerHome();
    });
    $('btn-mapmode').addEventListener('click', function () {
      if (UI.toggleMapFilterOverlay) UI.toggleMapFilterOverlay();
    });
    if (UI.initMapFilterOverlayEvents) UI.initMapFilterOverlayEvents();
    const btnMusic = $('btn-music');
    if (btnMusic) {
      btnMusic.addEventListener('click', function () {
        if (UI.toggleMusicOverlay) UI.toggleMusicOverlay();
      });
    }
    const btnFind = $('btn-find');
    if (btnFind) {
      btnFind.addEventListener('click', function () {
        if (UI.toggleFindOverlay) UI.toggleFindOverlay();
      });
    }
    if (UI.initFindOverlayEvents) UI.initFindOverlayEvents();
    const marketGood = $('market-lens-good');
    if (marketGood) {
      let marketOptions = '';
      for (const id in FBDATA.marketGoods) {
        const def = FBDATA.marketGoods[id];
        marketOptions += '<option value="' + id + '">' +
          esc((def.icon || '') + ' ' + FB.T(def.name)) + '</option>';
      }
      marketGood.innerHTML = marketOptions;
      marketGood.value = 'provisions';
      marketGood.addEventListener('change', function () {
        FB.map.marketGood = marketGood.value;
        FB.map.request();
      });
    }
    $('market-lens-details').addEventListener('click', function () {
      if (FB.ui.showMarket && FB.state) {
        FB.ui.showMarket(FB.map.selected || FB.state.player.provinceId,
          FB.map.marketGood || 'provisions');
      }
    });
    $('travel-picker-cancel').addEventListener('click', function () {
      UI.cancelTravelPicker(true);
    });
    $('travel-picker-back').addEventListener('click', function () {
      if (!$('travel-picker-back').disabled) UI.cancelTravelPicker(false);
    });
    $('travel-picker-continue').addEventListener('click', SH.reviewTravelChoice);

    const raidCancel = $('raid-picker-cancel');
    if (raidCancel) {
      raidCancel.addEventListener('click', function () {
        if (UI.closeRaidMapPicker) UI.closeRaidMapPicker(true);
      });
    }
    const raidList = $('raid-picker-list');
    if (raidList) {
      raidList.addEventListener('click', function () {
        if (UI.returnToRaidList) UI.returnToRaidList();
      });
    }
    const raidStrat = $('raid-picker-strategy');
    if (raidStrat) {
      raidStrat.addEventListener('change', function () {
        if (UI.raidStrategyChanged) UI.raidStrategyChanged(raidStrat.value);
      });
    }
    const raidLaunch = $('raid-picker-launch');
    if (raidLaunch) {
      raidLaunch.addEventListener('click', function () {
        if (UI.executeRaidFromMap) UI.executeRaidFromMap();
      });
    }
    const warCancel = $('war-picker-cancel');
    if (warCancel) {
      warCancel.addEventListener('click', function () {
        if (UI.closeWarMapPicker) UI.closeWarMapPicker(false);
      });
    }
    const warList = $('war-picker-list');
    if (warList) {
      warList.addEventListener('click', function () {
        if (UI.returnToWarList) UI.returnToWarList();
      });
    }
    const warReview = $('war-picker-review');
    if (warReview) {
      warReview.addEventListener('click', function () {
        if (UI.reviewWarFromMap) UI.reviewWarFromMap();
      });
    }

    /* Map tap precedence. A settlement marker hit carries its parent county
       into every targeting mode, so a marker never blocks the county beneath
       it; only ordinary browsing additionally opens the settlement sheet. The
       birthplace picker's settlement stage is the one exception — it consumes
       the marker itself. */
    FB.map.onTap = function (pr, wx, wy, site) {
      // a marker hit resolves to its parent county for every targeting mode
      if (site && FB.world && FB.world.byId) {
        const parent = FB.world.byId[site.pid];
        if (parent) pr = parent;
      }
      if (FB.game.pickMode) {
        /* settlement stage: a marker in the chosen county is the birthplace
           (the collapse above rewrites only pr, never site) */
        if (site && FB.game.pickSettlement && FB.game.pickSettlement(site)) return;
        FB.game.pickProvince(pr);
        return;
      }
      if (UI.travelPickerOpen()) {
        if (pr) UI.travelPickProvince(pr.id, false);
        return;
      }
      if (UI.raidPickerOpen && UI.raidPickerOpen()) {
        if (pr) UI.raidPickProvince(pr.id, false);
        return;
      }
      if (UI.warPickerOpen && UI.warPickerOpen()) {
        if (pr) UI.warPickProvince(pr.id, false);
        return;
      }
      const s = FB.state;
      // armies first: select your host, or march the selected host somewhere
      if (s && FB.armyTap && FB.armyTap(s, pr, wx, wy)) return;
      if (pr) UI.selectProvince(pr.id);
      // ordinary browsing: the parent county is selected above, so the map
      // highlight and sheet context agree — open the exact settlement
      if (site && pr && s && s.player && !FB.game.observe && !UI.eventsBusy()) {
        UI.showSettlement(site.pid, site.index);
      }
    };
    // click any character row → their sheet; any trait chip → its meaning;
    // item chips open the item card (a toast while an event holds the stage);
    // a liege link opens the liege's sheet
    document.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      // a topbar resource opens its per-season source breakdown (tap path;
      // desktop also gets it on click, and keyboard Enter/Space clicks natively)
      const statBtn = e.target.closest('#tb-stats .stat[data-stat]');
      if (statBtn && FB.state && !FB.game.observe && !UI.eventsBusy()) {
        UI.showStatModal(statBtn.getAttribute('data-stat'));
        return;
      }
      const lnk = e.target.closest('[data-liege]');
      if (lnk && FB.state && !UI.eventsBusy()) { UI.showLiegeModal(lnk.getAttribute('data-liege')); return; }
      const enemyBtn = e.target.closest('[data-war-enemy]');
      if (enemyBtn && FB.state && UI.highlightEnemyRealm) {
        UI.highlightEnemyRealm(enemyBtn.getAttribute('data-war-enemy'));
        return;
      }
      const modifierChip = e.target.closest('.modifierchip[data-modifier]');
      if (modifierChip && FB.state) {
        UI.showModifierModal(
          modifierChip.getAttribute('data-modifier'),
          modifierChip.getAttribute('data-modifier-scope'),
          modifierChip.getAttribute('data-modifier-pid')
        );
        return;
      }
      const chip = e.target.closest('.traitchip[data-trait], .traitchip[data-ailment]');
      if (chip) {
        if (chip.closest('#genmodal.justice-modal, #genmodal .suitor-list')) {
          chip.setAttribute('tabindex', '0');
          chip.focus({ preventScroll:true });
        }
        if (chip.hasAttribute('data-ailment')) UI.showAilmentModal(chip.getAttribute('data-ailment'));
        else UI.showTraitModal(chip.getAttribute('data-trait'));
        return;
      }
      const ichip = e.target.closest('.traitchip[data-item], .traitchip[data-itemview]');
      if (ichip && FB.state) {
        const iid = ichip.getAttribute('data-item') || ichip.getAttribute('data-itemview');
        const item = FB.resolveItem(FB.state, iid);
        if (item && UI.eventsBusy()) {
          UI.toastMessage(null, item.def.icon + ' ' + FB.itemName(FB.state, iid) + ' — ' +
            dt(FB.state, 'item', item.defId, item.def, 'desc'));
        } else if (item) {
          UI.showItemModal(iid, !ichip.hasAttribute('data-item'));
        }
        return;
      }
      const familyChip = e.target.closest('.ftchip[data-cid]');
      if (familyChip && FB.state && !UI.eventsBusy()) {
        UI.showCharModal(familyChip.getAttribute('data-cid'), {
          view:'family-tree',
          familyTreeState:SH.captureFamilyTreeView
            ? SH.captureFamilyTreeView() : null
        });
        return;
      }
      const row = e.target.closest('.charrow[data-cid], .charcard[data-cid]');
      if (row && FB.state && !UI.eventsBusy()) UI.showCharModal(row.getAttribute('data-cid'));
    });
    // clicking the dark backdrop closes a dismissable dialog
    $('genmodal').addEventListener('click', function (e) {
      if (e.target === this && UI._gmDismiss) UI.closeModalStack();
    });
    // instant hover tooltip for the topbar resources and trait/item chips (desktop)
    if (!FB.isTouch) {
      const tip = document.createElement('div');
      tip.id = 'tooltip';
      tip.className = 'hidden';
      tip.setAttribute('role', 'tooltip');
      document.body.appendChild(tip);
      let hideTipTimer = null;
      function cancelHideTip() {
        if (hideTipTimer) {
          clearTimeout(hideTipTimer);
          hideTipTimer = null;
        }
      }
      function scheduleHideTip() {
        if (hideTipTimer) return;
        hideTipTimer = setTimeout(function () {
          hideTipTimer = null;
          tip.classList.add('hidden');
          resetTipSize();
        }, 160);
      }
      function hideTipImmediately() {
        cancelHideTip();
        tip.classList.add('hidden');
        resetTipSize();
      }
      SH.hideTooltip = hideTipImmediately;
      tip.addEventListener('mouseenter', cancelHideTip);
      tip.addEventListener('mouseleave', scheduleHideTip);
      function resetTipSize() {
        tip.style.width = '';
        tip.style.maxWidth = '';
        tip.style.maxHeight = '';
        tip.style.overflowY = '';
        tip.style.boxSizing = '';
      }
      function tooltipContentHtml(detailsHtml, contentClass) {
        const classes = String(contentClass || '').split(/\s+/).filter(function (name) {
          return name && name !== 'hidden' && /^[a-zA-Z0-9_-]+$/.test(name);
        });
        return '<div class="tooltip-content' +
          (classes.length ? ' ' + classes.map(function (name) {
            return esc(name);
          }).join(' ') : '') + '">' +
          detailsHtml + '</div>';
      }
      function simpleTooltipHtml(title, body, leadMeta, metaParts) {
        let h = '<div class="tooltip-title">' + esc(title) + '</div>';
        if (leadMeta) {
          h += '<div class="tooltip-meta">' + esc(leadMeta) + '</div>';
        }
        if (body) h += '<div class="tooltip-copy">' + esc(body) + '</div>';
        for (const part of metaParts || []) {
          if (part) h += '<div class="tooltip-meta">' + esc(part) + '</div>';
        }
        return tooltipContentHtml(h, 'tooltip-simple');
      }
      function showSideTip(anchorEl, detailsHtml, options) {
        if (!detailsHtml) return false;
        const opts = options || {};
        cancelHideTip();
        const edge = 8;
        const gap = 10;
        let width = Math.min(320, Math.max(180,
          window.innerWidth - edge * 2));
        const modalCard = opts.modalLeft && anchorEl.closest
          ? anchorEl.closest('.modalcard') : null;
        const modalRect = modalCard && modalCard.getBoundingClientRect();
        const modalLeftRoom = modalRect
          ? modalRect.left - edge - gap : 0;
        const placeLeftOfModal = !!(modalRect && modalLeftRoom >= 180);
        if (placeLeftOfModal) width = Math.min(width, modalLeftRoom);
        tip.style.boxSizing = 'border-box';
        tip.style.width = width + 'px';
        tip.style.maxWidth = width + 'px';
        const navigation = opts.avoidFooter && anchorEl.closest('.modalcard');
        const footer = navigation && navigation.querySelector('.modal-navigation');
        const bottom = footer ? Math.min(window.innerHeight - edge,
          footer.getBoundingClientRect().top - gap) : window.innerHeight - edge;
        const maxH = footer ? Math.max(0, bottom - edge)
          : Math.max(120, window.innerHeight - edge * 2);
        tip.style.maxHeight = maxH + 'px';
        tip.style.overflowY = 'auto';
        tip.innerHTML = tooltipContentHtml(detailsHtml, opts.contentClass);
        if (FB.paintFaces && FB.state &&
            tip.querySelector('canvas.pface, canvas.crest')) {
          FB.paintFaces(tip, FB.state, { immediate:true });
        }
        tip.classList.remove('hidden');
        const r = anchorEl.getBoundingClientRect();
        const tr = tip.getBoundingClientRect();
        let left;
        if (placeLeftOfModal) {
          left = modalRect.left - gap - tr.width;
        } else {
          left = r.right + gap;
          if (left + tr.width > window.innerWidth - edge) {
            left = r.left - gap - tr.width;
          }
        }
        left = Math.max(edge, Math.min(
          window.innerWidth - edge - tr.width, left));
        let top = Math.max(edge, Math.min(r.top,
          bottom - tr.height));
        if (tr.height + edge >= bottom) {
          top = edge;
        }
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
        return true;
      }
      function showEventChoiceTip(control) {
        if (eventChoiceUsesDisclosure()) {
          hideTipImmediately();
          return false;
        }
        const row = control && control.closest
          ? control.closest('.event-choice') : null;
        const details = row && row.querySelector('.event-choice-details');
        if (!details) return false;
        return showSideTip(control, details.innerHTML, {
          contentClass:details.className
        });
      }
      function showActionTip(control) {
        const btn = control && control.closest
          ? control.closest('[data-action-tooltip], .actionbtn') : null;
        if (btn && eventChoiceUsesDisclosure()) {
          hideTipImmediately();
          return false;
        }
        const detailsId = btn && btn.getAttribute('aria-describedby');
        const details = btn && ((detailsId && $(detailsId)) ||
          btn.querySelector('.event-choice-details'));
        if (!details) return false;
        return showSideTip(btn, details.innerHTML, {
          contentClass:details.className,
          modalLeft:btn.hasAttribute('data-action-tooltip') &&
            btn.getAttribute('data-tooltip-anchor') !== 'control'
        });
      }
      function showSettCardTip(infoBtn) {
        if (eventChoiceUsesDisclosure()) {
          hideTipImmediately();
          return false;
        }
        const btn = infoBtn.classList && infoBtn.classList.contains('settcard-info')
          ? infoBtn : (infoBtn.querySelector ? infoBtn.querySelector('.settcard-info') : null);
        const detId = btn ? btn.getAttribute('aria-controls') : infoBtn.getAttribute('aria-controls');
        const details = detId && $(detId);
        if (!details) { scheduleHideTip(); return false; }
        const card = (btn && btn.closest('.settcard')) || (infoBtn.closest && infoBtn.closest('.settcard')) || infoBtn;
        return showSideTip(card, details.innerHTML, {
          contentClass:details.className,
          avoidFooter:!!card.closest('.conversion-modal')
        });
      }
      function showRulerCardTip(control) {
        if (eventChoiceUsesDisclosure() || !UI.councilRulerTooltipHtml ||
            !FB.state) return false;
        const rid = control.getAttribute('data-ruler-card-tooltip');
        if (!rid) return false;
        return showSideTip(control,
          UI.councilRulerTooltipHtml(FB.state, rid), { modalLeft:true });
      }
      function showFamilyTreeCharacterTip(control) {
        if (!FB.state || !UI.charCardHtml) return false;
        const chip = control.closest('.ftchip[data-cid]');
        const c = chip && FB.state.chars[chip.getAttribute('data-cid')];
        if (!c) return false;
        return showSideTip(control,
          '<div class="family-tree-character-tooltip">' +
          UI.charCardHtml(FB.state, c, false, true) +
          (UI.familyTreeStatusHtml
            ? UI.familyTreeStatusHtml(FB.state, c) : '') + '</div>', { avoidFooter:true });
      }
      let focusedCardTip = false;
      let tipPointerX = null, tipPointerY = null;
      // Scrolling a keyboard-focused card under a stationary pointer must not
      // replace its tooltip with the card that happens to pass under the mouse.
      document.addEventListener('mousemove', function (e) {
        const moved = e.clientX !== tipPointerX || e.clientY !== tipPointerY;
        tipPointerX = e.clientX; tipPointerY = e.clientY;
        if (focusedCardTip && moved) {
          focusedCardTip = false;
          showHoverTip(e);
        }
      });
      /* A tooltip reads the campaign, so one asked for in the middle of a day
         waits: the end of the skip shows whatever is then under the pointer. */
      let hoverWaits = false;
      function tipMustWait() {
        return !!(FB.game && FB.game.dayOpen && FB.game.dayOpen());
      }
      showWaitingTip = function () {
        if (!hoverWaits) return;
        hoverWaits = false;
        const under = document.elementFromPoint(tipPointerX, tipPointerY);
        if (under) showHoverTip({ target:under, clientX:tipPointerX, clientY:tipPointerY });
      };
      function showHoverTip(e) {
        hoverWaits = tipMustWait();
        if (hoverWaits) {
          tipPointerX = e.clientX; tipPointerY = e.clientY;
          scheduleHideTip();
          return;
        }
        if (coachEl && !coachmarkBlocked(coachItem)) {
          hideTipImmediately();
          return;
        }
        if (focusedCardTip) return;
        tipPointerX = e.clientX; tipPointerY = e.clientY;
        if (!e.target || !e.target.closest) { scheduleHideTip(); return; }
        if (e.target.closest('#tooltip')) {
          cancelHideTip();
          return;
        }
        const familyPortrait = e.target.closest('.ftchip[data-cid] .pface');
        if (familyPortrait) {
          if (showFamilyTreeCharacterTip(familyPortrait)) return;
          scheduleHideTip();
          return;
        }
        const eventChoice = e.target.closest('.event-choice .evopt');
        if (eventChoice) {
          if (showEventChoiceTip(eventChoice)) return;
          scheduleHideTip();
          return;
        }
        const bldBtn = e.target.closest('#gm-body .actionbtn[data-build], ' +
          '#gm-body .actionbtn[data-bquick], #gm-body [data-action-tooltip]');
        if (bldBtn) {
          if (showActionTip(bldBtn)) return;
          scheduleHideTip();
          return;
        }
        const rulerHeraldry = e.target.closest('[data-ruler-card-tooltip]');
        if (rulerHeraldry) {
          if (showRulerCardTip(rulerHeraldry)) return;
          scheduleHideTip();
          return;
        }
        const settCard = e.target.closest('.settcard');
        if (settCard) {
          if (showSettCardTip(settCard)) return;
          scheduleHideTip();
          return;
        }
        // hovering a topbar resource shows what feeds it, season by season
        const statEl = e.target.closest('#tb-stats .stat[data-stat]');
        if (statEl && FB.state && !FB.game.observe) {
          cancelHideTip();
          resetTipSize();
          tip.innerHTML = tooltipContentHtml(
            SH.statBreakdownHtml(statEl.getAttribute('data-stat')),
            'tooltip-breakdown');
          tip.classList.remove('hidden');
          const sr = statEl.getBoundingClientRect();
          const edge = 8;
          const top = Math.max(edge, Math.min(window.innerHeight - 120, sr.bottom + 6));
          // The scroll box must fit below its actual top, not span the full viewport.
          tip.style.maxWidth = Math.max(0, Math.min(320, window.innerWidth - edge * 2)) + 'px';
          tip.style.maxHeight = Math.max(0, window.innerHeight - top - edge) + 'px';
          tip.style.left = Math.max(edge, Math.min(window.innerWidth - tip.getBoundingClientRect().width - edge, sr.left)) + 'px';
          tip.style.top = top + 'px';
          return;
        }
        const chip = e.target.closest('.traitchip[data-trait], .traitchip[data-ailment], .traitchip[data-item], .traitchip[data-itemview], .modifierchip[data-modifier]');
        if (!chip) { scheduleHideTip(); return; }
        cancelHideTip();
        resetTipSize();
        if (chip.hasAttribute('data-modifier')) {
          const id = chip.getAttribute('data-modifier');
          const scope = chip.getAttribute('data-modifier-scope') === 'county'
            ? 'county' : 'campaign';
          const pid = chip.getAttribute('data-modifier-pid');
          const def = FBDATA.modifiers && FBDATA.modifiers[id];
          const record = FB.state && modifierRecord(FB.state, id, scope, pid);
          if (!def || !record) { scheduleHideTip(); return; }
          const effects = modifierEffectText(FB.state, id, 1, false, record, pid);
          const upkeep = def.upkeep && def.upkeep.gold
            ? assetSeasonalMoneyCost(def.upkeep.gold) : '';
          tip.innerHTML = simpleTooltipHtml(
            def.icon + ' ' + dt(FB.state, 'modifier', id, def, 'name'),
            dt(FB.state, 'modifier', id, def, 'desc'), '', [
              [effects, upkeep].filter(function (part) {
                return !!part;
              }).join(' · '),
              modifierDurationText(FB.state, record, scope)
            ]);
        } else if (chip.hasAttribute('data-ailment')) {
          const a = FBDATA.ailments[chip.getAttribute('data-ailment')];
          const aid = chip.getAttribute('data-ailment');
          tip.innerHTML = a
            ? simpleTooltipHtml(a.icon + ' ' +
              dt(FB.state, 'ailment', aid, a, 'name'),
              dt(FB.state, 'ailment', aid, a, 'desc'), '', [])
            : simpleTooltipHtml('🤒 ' + FB.T('Ill'),
              FB.T('Sickness has taken hold.'), '', []);
        } else if (chip.hasAttribute('data-trait')) {
          const t = FBDATA.traits[chip.getAttribute('data-trait')];
          if (!t) { scheduleHideTip(); return; }
          const fx = traitFxText(t);
          const tid = chip.getAttribute('data-trait');
          tip.innerHTML = simpleTooltipHtml(
            t.icon + ' ' + dt(FB.state, 'trait', tid, t, 'name'),
            dt(FB.state, 'trait', tid, t, 'desc'),
            FB.T('Class: {className}', {
              className:SH.traitClassName(t)
            }), [t.earned ? FB.T('Earned: {guidance}', {
              guidance:dt(FB.state, 'trait', tid, t, 'earned')
            }) : '', fx]);
        } else {
          const iid = chip.getAttribute('data-item') || chip.getAttribute('data-itemview');
          const item = FB.state && FB.resolveItem(FB.state, iid);
          if (!item) { scheduleHideTip(); return; }
          const ifx = SH.itemFxText(item);
          const quality = item.ordinary ? FB.itemQualityName(item.quality) : rarityName(item.def.rarity);
          tip.innerHTML = simpleTooltipHtml(
            item.def.icon + ' ' + FB.itemName(FB.state, iid),
            dt(FB.state, 'item', item.defId, item.def, 'desc'),
            quality, [ifx, FB.T('worth ~{money:gold}', { gold:item.value })]);
        }
        const edge = 8;
        tip.style.maxWidth = Math.max(0, Math.min(320, window.innerWidth - edge * 2)) + 'px';
        tip.style.maxHeight = Math.max(0, window.innerHeight - edge * 2) + 'px';
        // Fix the width before measuring: the previous tooltip position must not
        // change line wrapping after the viewport bounds have been calculated.
        tip.style.left = edge + 'px';
        tip.style.top = edge + 'px';
        tip.classList.remove('hidden');
        const r = chip.getBoundingClientRect();
        let bounds = tip.getBoundingClientRect();
        tip.style.width = bounds.width + 'px';
        let left = Math.max(edge, Math.min(
          window.innerWidth - edge - bounds.width, r.left));
        let top = r.bottom + 6;
        if (top + bounds.height > window.innerHeight - edge) {
          if (r.top - 6 - bounds.height >= edge) {
            top = r.top - 6 - bounds.height;
          } else if (r.right + 6 + bounds.width <= window.innerWidth - edge ||
              r.left - 6 - bounds.width >= edge) {
            // A tall scrollable tooltip must not cover its own hover/click target.
            left = r.right + 6 + bounds.width <= window.innerWidth - edge
              ? r.right + 6 : r.left - 6 - bounds.width;
            top = Math.max(edge, Math.min(r.top,
              window.innerHeight - edge - bounds.height));
          } else {
            // Narrow layouts have no side room: scroll within the larger space
            // above or below the chip instead of clamping across it.
            const above = Math.max(0, r.top - 6 - edge);
            const below = Math.max(0, window.innerHeight - edge - r.bottom - 6);
            tip.style.maxHeight = Math.max(above, below) + 'px';
            bounds = tip.getBoundingClientRect();
            top = above > below ? r.top - 6 - bounds.height : r.bottom + 6;
          }
        }
        tip.style.left = left + 'px';
        tip.style.top = top + 'px';
      }
      document.addEventListener('mouseover', showHoverTip);
      document.addEventListener('click', function (e) {
        if (!e.target || !e.target.closest) return;
        if (e.target.closest('.ftchip[data-cid]')) {
          hideTipImmediately();
          return;
        }
        const actionTech = e.target.closest('#tooltip [data-action-tech]');
        if (actionTech && actionTech.dataset.actionTech) {
          hideTipImmediately();
          UI.showTechDetail(actionTech.dataset.actionTech);
          return;
        }
        if (e.target.closest('[data-action-tooltip]')) {
          hideTipImmediately();
          return;
        }
        const fortTech = e.target.closest('#tooltip [data-fort-tech]');
        if (fortTech && fortTech.dataset.fortTech) {
          hideTipImmediately();
          const bpid = fortTech.dataset.fortPid;
          const bidx = Number(fortTech.dataset.fortIdx);
          UI.showFortTechnology(bpid, bidx, fortTech.dataset.fortTech);
          return;
        }
        const fortStart = e.target.closest('#tooltip [data-fort-start]');
        if (fortStart && fortStart.dataset.fortStart) {
          const pid = fortStart.dataset.fortPid;
          const idx = Number(fortStart.dataset.fortIdx);
          const targetLevel = Number(fortStart.dataset.fortStart);
          hideTipImmediately();
          UI.showFortProject(pid, idx, targetLevel);
          return;
        }
      });
      document.addEventListener('focusin', function (e) {
        if (tipMustWait() || (coachEl && !coachmarkBlocked(coachItem))) {
          hideTipImmediately();
          return;
        }
        if (!e.target || !e.target.closest) return;
        if (e.target.closest('#tooltip')) {
          cancelHideTip();
          return;
        }
        const familyChip = e.target.closest('.ftchip[data-cid]');
        if (familyChip) {
          if (showFamilyTreeCharacterTip(
            familyChip.querySelector('.pface') || familyChip)) return;
          scheduleHideTip();
          return;
        }
        const bldBtnFocus = e.target.closest('#gm-body .actionbtn[data-build], ' +
          '#gm-body .actionbtn[data-bquick], #gm-body [data-action-tooltip]');
        if (bldBtnFocus) {
          if (showActionTip(bldBtnFocus)) return;
          scheduleHideTip();
          return;
        }
        const rulerHeraldry = e.target.closest('[data-ruler-card-tooltip]');
        if (rulerHeraldry) {
          if (showRulerCardTip(rulerHeraldry)) return;
          scheduleHideTip();
          return;
        }
        const settCardFocus = e.target.closest('.settcard');
        if (settCardFocus) {
          focusedCardTip = true;
          if (showSettCardTip(settCardFocus)) return;
          scheduleHideTip();
          return;
        }
        const eventChoice = e.target.closest('.event-choice .evopt');
        if (eventChoice && !showEventChoiceTip(eventChoice)) {
          scheduleHideTip();
        }
      });
      document.addEventListener('focusout', function (e) {
        focusedCardTip = false;
        if (!e.target || !e.target.closest) { scheduleHideTip(); return; }
        if (e.relatedTarget && e.relatedTarget.closest &&
            (e.relatedTarget.closest('#tooltip') ||
             e.relatedTarget.closest('.ftchip[data-cid]') ||
             e.relatedTarget.closest('[data-ruler-card-tooltip]') ||
             e.relatedTarget.closest('.settcard') ||
             e.relatedTarget.closest('.event-choice .evopt') ||
             e.relatedTarget.closest('#gm-body .actionbtn[data-build], ' +
               '#gm-body .actionbtn[data-bquick], #gm-body [data-action-tooltip]'))) {
          return;
        }
        scheduleHideTip();
      });
      window.addEventListener('resize', function () {
        /* A roomy desktop card can keep keyboard focus while a viewport
           change switches that card to its compact disclosure. Retire the
           desktop layer at the same boundary so it cannot cover the newly
           exposed ? control. */
        if (eventChoiceUsesDisclosure()) hideTipImmediately();
      });
    }
  };

  function signedTraitEffect(value) {
    return FB.signedNumber(Math.round(value * 1000) / 1000);
  }

  function siblingCourtshipTraitEffect(key, value) {
    const labels = {
      siblingInitiate:FB.T('Private affections'),
      siblingDynasticInitiate:FB.T('Dynastic duty'),
      siblingRiteInitiate:FB.T('Sanctioned custom'),
      siblingTabooInitiate:FB.T('Convention and desire'),
      siblingAccept:FB.T('Private sympathies'),
      siblingRiteAccept:FB.T('Sanctioned sympathies'),
      siblingIllicitAccept:FB.T('Secret sympathies'),
      siblingTabooAccept:FB.T('Sympathy over convention'),
      siblingDynasticAccept:FB.T('Dynastic sympathies'),
      siblingProposal:FB.T('Private resolve'),
      siblingRiteProposal:FB.T('Sanctioned resolve'),
      siblingTabooProposal:FB.T('Resolve over convention'),
      siblingDynasticProposal:FB.T('Dynastic resolve'),
      siblingExposure:FB.T('Discretion under scrutiny')
    };
    if (!Object.prototype.hasOwnProperty.call(labels, key)) return null;
    const exposure = key === 'siblingExposure';
    return {
      label:labels[key],
      value:value === 0 ? FB.T('Neutral') : exposure
        ? (value < 0 ? FB.T('Steady') : FB.T('Fragile'))
        : (value > 0 ? FB.T('Inclined') : FB.T('Reluctant'))
    };
  }

  function traitGroupedEffects(t) {
    const out = [];
    for (const group in t) {
      if (!Object.prototype.hasOwnProperty.call(t, group) ||
          group === 'earn' || group === 'name' || group === 'desc' ||
          group === 'earned') continue;
      const values = t[group];
      if (!values || typeof values !== 'object' || Array.isArray(values)) continue;
      for (const key in values) {
        if (!Object.prototype.hasOwnProperty.call(values, key)) continue;
        const value = Number(values[key]);
        if (!isFinite(value)) continue;
        const id = group + '.' + key;
        let label = id;
        let shown = signedTraitEffect(value);
        const siblingCourtship = group === 'courtship'
          ? siblingCourtshipTraitEffect(key, value) : null;
        if (siblingCourtship) {
          label = siblingCourtship.label;
          shown = siblingCourtship.value;
        } else if (id === 'assembly.voteChance') {
          label = 'Assembly vote chance';
          shown = FB.T('{amount} percentage points', {
            amount:signedTraitEffect(value * 100)
          });
        } else if (id === 'assembly.popularOpinion') {
          label = 'Positive Popular support gains';
          shown = FB.T('{amount}%', { amount:signedTraitEffect(value * 100) });
        } else if (id === 'travel.legDays') {
          label = 'Days per county leg';
        } else if (id === 'travel.roadIncident') {
          label = 'Ordinary road incidents';
          shown = FB.T('{amount}%', { amount:signedTraitEffect(value * 100) });
        } else if (id === 'war.levy') {
          label = 'Direct levy base';
          shown = FB.T('{amount}%', { amount:signedTraitEffect(value * 100) });
        } else if (id === 'estate.rent') {
          label = 'Direct demesne rent';
          shown = FB.T('{amount}%', { amount:signedTraitEffect(value * 100) });
        } else if (id === 'household.regard') {
          label = 'Positive spouse and blood-kin Standing';
          shown = FB.T('{amount}%', { amount:signedTraitEffect(value * 100) });
        }
        out.push({ label:label, value:shown });
      }
    }
    return out;
  }

  function traitFxText(t) {
    const parts = [];
    for (const k of FB.SKILLS) if (t[k]) parts.push(FB.T('{amount} {skill}', {
      amount: FB.signedNumber(t[k]), skill: FB.skillName(k)
    }));
    if (t.opinion) parts.push(FB.T('Standing {amount}',
      { amount: FB.signedNumber(t.opinion) }));
    if (t.health) parts.push(FB.T(t.health > 0 ? 'hardier' : 'frailer'));
    if (t.fert && t.fert !== 1) {
      parts.push(FB.T(t.fert > 1 ? 'more fertile' : 'less fertile'));
    }
    for (const effect of traitGroupedEffects(t)) {
      parts.push(FB.T('{effect}: {value}', {
        effect:FB.T(effect.label), value:effect.value
      }));
    }
    return parts.join(' · ');
  }

  /* ===== shared exports (bound by the later UI files) ===== */
  SH.$ = $;
  SH.actionLabel = actionLabel;
  SH.allianceText = allianceText;
  SH.automationAccess = automationAccess;
  SH.assetEffectSummary = assetEffectSummary;
  SH.assetCard = assetCard;
  SH.assetMoneyCost = assetMoneyCost;
  SH.assetSeasonalMoneyCost = assetSeasonalMoneyCost;
  SH.assetSummaryValue = assetSummaryValue;
  SH.bindCardInfoToggles = bindCardInfoToggles;
  SH.BUILDING_GROUPS = BUILDING_GROUPS;
  SH.buildingGroup = buildingGroup;
  SH.buildingGroupName = buildingGroupName;
  SH.buildingRulerBonusSources = buildingRulerBonusSources;
  SH.countyLandmarkRecords = countyLandmarkRecords;
  SH.bookmarkDevelopmentText = bookmarkDevelopmentText;
  SH.characterStandingContext = characterStandingContext;
  SH.childIdentityPreviewText = childIdentityPreviewText;
  SH.closeEquipmentPickerRaw = closeEquipmentPickerRaw;
  SH.councilSeatDesc = councilSeatDesc;
  SH.councilSeatName = councilSeatName;
  SH.countyCountText = countyCountText;
  SH.countyProjectPolicyEffectText = countyProjectPolicyEffectText;
  SH.cultureName = cultureName;
  SH.dt = dt;
  SH.epithetText = epithetText;
  SH.esc = esc;
  SH.eventChoiceUsesDisclosure = eventChoiceUsesDisclosure;
  SH.eventModifierPreview = eventModifierPreview;
  SH.firstMissingTech = firstMissingTech;
  SH.foreignPolicyStanceText = foreignPolicyStanceText;
  SH.foreignPolicyStatusText = foreignPolicyStatusText;
  SH.heirEligibilityText = heirEligibilityText;
  SH.hintFor = hintFor;
  SH.captureModalView = captureModalView;
  SH.householdStandardLevelDesc = householdStandardLevelDesc;
  SH.householdStandardLevelName = householdStandardLevelName;
  SH.householdStandardName = householdStandardName;
  SH.householdStandardsSummaryParts = householdStandardsSummaryParts;
  SH.householdStandardsSummary = householdStandardsSummary;
  SH.initLargeListSurface = initLargeListSurface;
  SH.interactionCardHtml = interactionCardHtml;
  SH.kv = kv;
  SH.largeListRowAttrs = largeListRowAttrs;
  SH.largeListSurfaceHtml = largeListSurfaceHtml;
  SH.largeListViews = largeListViews;
  SH.menText = menText;
  SH.realmHostText = realmHostText;
  SH.realmFieldMen = realmFieldMen;
  SH.mobileLayoutNow = mobileLayoutNow;
  SH.mobileNavClosed = mobileNavClosed;
  SH.mobileNavClosedAll = mobileNavClosedAll;
  SH.mobileNavEnsure = mobileNavEnsure;
  SH.mobileNavPush = mobileNavPush;
  SH.mobileNavRequestBack = mobileNavRequestBack;
  SH.modalHistoryBack = modalHistoryBack;
  SH.modifierChips = modifierChips;
  SH.modifierDurationText = modifierDurationText;
  SH.modifierEffectText = modifierEffectText;
  SH.modifierEffectParts = function (s, id) { return modifierEffectText(s, id, 1, true); };
  SH.modifierRecord = modifierRecord;
  SH.modifierSourceText = modifierSourceText;
  SH.normalizeModalFooter = normalizeModalFooter;
  SH.openModal = openModal;
  SH.panelh = panelh;
  SH.personAssignmentCard = personAssignmentCard;
  SH.rawKv = rawKv;
  SH.reviewFactsCard = reviewFactsCard;
  SH.formRow = formRow;
  SH.formRowsHtml = formRowsHtml;
  SH.filePickerHtml = filePickerHtml;
  SH.bindFilePickers = bindFilePickers;
  SH.stepperControl = stepperControl;
  SH.bindFormSteppers = bindFormSteppers;
  SH.reviewPersonHtml = reviewPersonHtml;
  SH.reviewPeopleHtml = reviewPeopleHtml;
  SH.reviewActionCardHtml = reviewActionCardHtml;
  SH.reviewActionsHtml = reviewActionsHtml;
  SH.foldHtml = foldHtml;
  SH.setFold = setFold;
  SH.bindFolds = bindFolds;
  SH.openFolds = openFolds;
  SH.sectionTabsHtml = sectionTabsHtml;
  SH.bindSectionTabs = bindSectionTabs;
  SH.positionDesc = positionDesc;
  SH.positionEffectText = positionEffectText;
  SH.positionName = positionName;
  SH.rarityName = rarityName;
  SH.realmStandingContext = realmStandingContext;
  SH.refreshLargeListKeyhints = refreshLargeListKeyhints;
  SH.religionName = religionName;
  SH.replacePanelMarkup = replacePanelMarkup;
  SH.researchNumber = researchNumber;
  SH.resetPanelMarkup = resetPanelMarkup;
  SH.restoreModalView = restoreModalView;
  SH.rivalryHeatName = rivalryHeatName;
  SH.roleName = roleName;
  SH.settlementDevelopmentText = settlementDevelopmentText;
  SH.settlementChangeName = settlementChangeName;
  SH.settlementKindName = settlementKindName;
  SH.settlementKindIcon = settlementKindIcon;
  SH.councilSeatIcon = councilSeatIcon;
  SH.houseTitle = houseTitle;
  SH.chronicleTitle = chronicleTitle;
  SH.dayCountText = dayCountText;
  SH.plotCountText = plotCountText;
  SH.rulerCountText = rulerCountText;
  SH.yearCountText = yearCountText;
  SH.ofCountiesText = ofCountiesText;
  SH.signedNumber = signedNumber;
  SH.leadingMinus = leadingMinus;
  SH.socialAttentionSummary = socialAttentionSummary;
  SH.standingBand = standingBand;
  SH.standingClass = standingClass;
  SH.standingEffectRow = standingEffectRow;
  SH.standingSpan = standingSpan;
  SH.standingText = standingText;
  SH.standingValue = standingValue;
  SH.techCostEstimateText = techCostEstimateText;
  SH.techDevelopmentScore = techDevelopmentScore;
  SH.techEstimatedSeasons = techEstimatedSeasons;
  SH.techRequirementText = techRequirementText;
  SH.technologyName = technologyName;
  SH.terrainName = terrainName;
  SH.traitGroupedEffects = traitGroupedEffects;
  SH.wireInteractionCard = wireInteractionCard;
})();
