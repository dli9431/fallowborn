/* Fallowborn — UI: the retained panels: Deeds, Self, Kin, Network, Land, Chronicle; tabs and drawers (split from ui.js). Loads after
   ui_misc.js; shares internals through FB.ui._shared. */
/* Contents: the retained panels: Deeds, Self, Kin, Network, Land, Chronicle; tabs and drawers */
window.FB = window.FB || {};

(function () {
  'use strict';

  const UI = FB.ui;
  const SH = UI._shared;
  const $ = SH.$;
  const actionLabel = SH.actionLabel;
  const allianceText = SH.allianceText;
  const countyCountText = SH.countyCountText;
  const ofCountiesText = SH.ofCountiesText;
  const countyLandmarkRecords = SH.countyLandmarkRecords;
  const countyProjectPolicyEffectText = SH.countyProjectPolicyEffectText;
  const cultureName = SH.cultureName;
  const dt = SH.dt;
  const epithetText = SH.epithetText;
  const esc = SH.esc;
  const firstMissingTech = SH.firstMissingTech;
  const foreignPolicyStanceText = SH.foreignPolicyStanceText;
  const foreignPolicyStatusText = SH.foreignPolicyStatusText;
  const householdStandardsSummary = SH.householdStandardsSummary;
  const householdStandardsSummaryParts = SH.householdStandardsSummaryParts;
  const initLargeListSurface = SH.initLargeListSurface;
  const kv = SH.kv;
  const rawKv = SH.rawKv;
  const reviewFactsCard = SH.reviewFactsCard;
  const reviewPersonHtml = SH.reviewPersonHtml;
  const reviewPeopleHtml = SH.reviewPeopleHtml;
  const reviewActionCardHtml = SH.reviewActionCardHtml;
  const reviewActionsHtml = SH.reviewActionsHtml;
  const largeListRowAttrs = SH.largeListRowAttrs;
  const largeListSurfaceHtml = SH.largeListSurfaceHtml;
  const menText = SH.menText;
  const realmHostText = SH.realmHostText;
  const mobileLayoutNow = SH.mobileLayoutNow;
  const mobileNavClosed = SH.mobileNavClosed;
  const mobileNavPush = SH.mobileNavPush;
  const modifierChips = SH.modifierChips;
  const openModal = SH.openModal;
  const panelh = SH.panelh;
  const positionDesc = SH.positionDesc;
  const positionEffectText = SH.positionEffectText;
  const positionName = SH.positionName;
  const religionName = SH.religionName;
  const replacePanelMarkup = SH.replacePanelMarkup;
  const roleName = SH.roleName;
  const settlementDevelopmentText = SH.settlementDevelopmentText;
  const signedNumber = SH.signedNumber;
  const socialAttentionSummary = SH.socialAttentionSummary;
  const standingClass = SH.standingClass;
  const standingEffectRow = SH.standingEffectRow;
  const standingSpan = SH.standingSpan;
  const standingText = SH.standingText;
  const standingValue = SH.standingValue;
  const techDevelopmentScore = SH.techDevelopmentScore;
  const technologyName = SH.technologyName;
  const terrainName = SH.terrainName;

  SH.activeTab = 'actions';    // right panel: actions | prov | network | log
  let activeLeftTab = 'char';   // left panel: char | family (Self open by default)
  let kinRenderedState = null;
  let kinRenderedFamilyRevision = -1;
  const LEFT_TABS = ['char', 'family'];
  const actionGroupsOpen = {};
  /* Each life opens a section once for every newly waiting story stage; a
     later collapse by the player then stands until another stage waits. */
  let storyDecisionsSeen = {};
  let storyDecisionsState = null;
  const selfSectionsOpen = { titles:false, possessions:false };
  const DEED_ITEM_KEYS = ['q', 'w', 'e', 'a', 's', 'd', 'z', 'x', 'c'];
  let activeActionSection = null;
  let activeActionState = null;
  let actionsRenderedState = null;
  let actionsRenderedLocale = '';
  let actionsRenderedGrouping = '';
  let actionsVisibleSignature = '';
  let actionsSectionsSignature = '';
  let actionsLifeStage = '';
  let actionsAwayMarket = '';
  let deedStatusRefreshedState = null;
  let deedStatusRefreshedTurn = 0;
  let actionsDirty = true;
  const LIVE_DEED_STATUS_DAYS = 7;
  let recurringAlertState = null;
  let recurringAlertCharacter = null;
  let recurringReadiness = {};
  let recurringHighlights = {};
  let recurringNotices = {};
  let revealingRecurringDeed = false;

  /* Independent of mounted accordion rows: closed sections can become ready.
     All bookkeeping is transient and status checks consume no game RNG. */
  function refreshRecurringDeedAlerts(visibleDeeds) {
    const s = FB.state, g = FB.game;
    const enabled = s && g && !g.observe && g.uiPrefs.highlightReadyDeeds;
    if (!enabled && recurringAlertState === null) return;
    const reset = !enabled || recurringAlertState !== s ||
      recurringAlertCharacter !== s.player.charId;
    if (reset) {
      recurringReadiness = {};
      recurringHighlights = {};
      recurringNotices = {};
      recurringAlertState = enabled ? s : null;
      recurringAlertCharacter = enabled ? s.player.charId : null;
    }
    if (enabled) {
      const next = {};
      const visible = {};
      // An exact Deeds render just enumerated visibility in this same turn.
      // Reuse that list only for this refresh; standalone alerts re-evaluate.
      const listed = Array.isArray(visibleDeeds) ? visibleDeeds : FB.listInstants(s, { deferEligibility:true });
      for (const item of listed) visible[item.a.id] = true;
      for (const action of FB.recurringDeeds(s)) {
        const status = FB.instantStatus(s, action.id, {
          shown:!!visible[action.id], deferPreview:true
        });
        const last = (s.player.cooldowns || {})[action.id];
        const previous = recurringReadiness[action.id];
        next[action.id] = { ready:status.can, last:last };
        if (!reset && status.can && previous &&
            (!previous.ready || previous.last !== last)) {
          recurringHighlights[action.id] = true;
          recurringNotices[action.id] = true;
        }
        if (!status.can) {
          delete recurringHighlights[action.id];
          delete recurringNotices[action.id];
        }
      }
      recurringReadiness = next;
      for (const id in recurringHighlights) {
        if (!next[id]) {
          delete recurringHighlights[id];
          delete recurringNotices[id];
        }
      }
      if (!revealingRecurringDeed && !g.fastForwarding && !UI.deedInteractionBusy()) {
        for (const action of FB.recurringDeeds(s)) {
          if (!recurringNotices[action.id]) continue;
          revealingRecurringDeed = true;
          let revealed = false;
          try {
            revealed = UI.revealDeedAction(action.id, { preserveMounted:true });
          } finally {
            revealingRecurringDeed = false;
          }
          if (revealed) {
            delete recurringNotices[action.id];
            // Keep the mounted controls and keyboard focus during the pause refresh.
            if (!g.paused) g.setPaused(true, { liveTick:true });
            break; // one scroll per refresh; other ready cards remain queued
          }
        }
      }
    }
    document.querySelectorAll('#tab-actions [data-action-id]').forEach(function (button) {
      const row = button.closest('.deed-entry');
      if (!row) return;
      const highlighted = !!recurringHighlights[button.getAttribute('data-action-id')];
      row.classList.toggle('deed-ready', highlighted);
      if (highlighted) patchVisibleDeedStatus(s, button, button.getAttribute('data-action-id'));
      let badge = row.querySelector('.deed-ready-label');
      if (highlighted && !badge) {
        badge = document.createElement('span');
        badge.className = 'deed-ready-label';
        badge.setAttribute('role', 'status');
        button.appendChild(badge); // styles the deed button as ready again
      }
      if (highlighted) {
        const label = FB.T('Ready again');
        if (badge.textContent !== label) badge.textContent = label;
      } else if (badge) badge.remove();
    });
  }
  UI.refreshRecurringDeedAlerts = refreshRecurringDeedAlerts;
  let focusSectionOpen = true;
  function markActionsDirty() {
    actionsDirty = true;
  }

  function actionLifeStage(state) {
    const player = state && state.player;
    const character = player && state.chars && state.chars[player.charId];
    if (!player || !character) return '';
    return player.charId + ':' +
      (FB.ageOf(character, state.date.year) >= 16 ? 'adult' : 'minor');
  }

  function deedGroupingStyle() {
    return FB.game && FB.game.uiPrefs && FB.game.uiPrefs.groupDeedsByActionType
      ? 'action-type' : 'theme';
  }

  function deedPanelSections() {
    return FB.deeds.sections(FB.state, deedGroupingStyle());
  }

  /* Deed sections with no listed deed render no header, so they take no
     section number either. renderActions refreshes this before any hint. */
  let emptyDeedSections = {};
  function deedActionGroups() {
    return deedPanelSections().filter(function (section) {
      return section.type === 'focus' ||
        section.type === 'deeds' && !emptyDeedSections[section.id];
    });
  }

  function focusSectionId() {
    const section = deedActionGroups().find(function (item) { return item.type === 'focus'; });
    return section ? section.id : null;
  }

  function sectionsForFocus() {
    return deedActionGroups().find(function (section) { return section.type === 'focus'; });
  }

  function deedGroupForAction(action) {
    return FB.deeds.sectionForAction(action, deedGroupingStyle());
  }

  function deedGroupForId(id) {
    return deedGroupForAction(FB.deeds.action(id));
  }

  function deedSectionsSignature() {
    return String(FB.actionCatalogRevision) + ':' + deedPanelSections().map(function (section) {
      return section.id;
    }).join('|');
  }
  const NETWORK_SECTIONS = [
    'household', 'connections', 'trade', 'politics', 'realm', 'local-folk'
  ];
  let activeNetworkSection = null;
  let activeNetworkState = null;
  const ACTION_SHORTCUT_KEYS = [
    'a', 'i', 'j', 'o', 'p', 'q', 'w', 'x', 'z'
  ];

  function focusShortcutTarget(focus) {
    return focus.shortcutFamily
      ? 'focus-family:' + focus.shortcutFamily : 'focus:' + focus.id;
  }

  function shortcutFamilyLabel(id) {
    if (id === 'farmer-work') return FB.T('Farming work focus');
    return FB.T('Role-specific daily focus');
  }

  function shortcutBindings() {
    const prefs = FB.game && FB.game.uiPrefs;
    const saved = prefs && prefs.actionBindings &&
      typeof prefs.actionBindings === 'object'
      ? prefs.actionBindings : {};
    const available = {};
    for (const key of ACTION_SHORTCUT_KEYS) {
      if (saved[key]) available[key] = saved[key];
    }
    return available;
  }

  function shortcutKeyFor(target) {
    const bindings = shortcutBindings();
    for (const key of ACTION_SHORTCUT_KEYS) {
      if (bindings[key] === target) return key.toUpperCase();
    }
    return '';
  }

  function shortcutHintFor(target) {
    if (FB.isTouch) return '';
    const key = shortcutKeyFor(target);
    return key ? '<span class="keyhint action-keyhint">' + esc(key) + '</span>' : '';
  }

  function actionSectionIndex(id) {
    const groups = deedActionGroups();
    for (let i = 0; i < groups.length; i++) {
      if (groups[i].id === id) return i;
    }
    return -1;
  }

  function actionSectionHintFor(id) {
    const index = actionSectionIndex(id);
    if (FB.isTouch || index < 0 || index >= 9) return '';
    return '<span class="keyhint deed-section-keyhint">' +
      (index + 1) + '</span>';
  }

  function deedItemHintFor(index) {
    if (FB.isTouch || index < 0) return '';
    const keyCount = DEED_ITEM_KEYS.length;
    if (index < keyCount) {
      return '<span class="keyhint deed-item-keyhint">' +
        DEED_ITEM_KEYS[index].toUpperCase() + '</span>';
    }
    if (index < keyCount * 2) {
      return '<span class="keyhint deed-item-keyhint">⇧' +
        DEED_ITEM_KEYS[index - keyCount].toUpperCase() + '</span>';
    }
    return '';
  }

  function actionSectionButtons(box, id) {
    const body = box.querySelector('[data-action-group-body="' + id + '"]');
    if (!body || body.hidden) return [];
    // Story entries lead their section, so they take its first item keys.
    return id === focusSectionId()
      ? body.querySelectorAll('[data-focus-id]')
      : body.querySelectorAll('[data-action-id], [data-story-card], [data-story-affairs]');
  }

  /* Attached stories sit inside the deeds sections that own their decisions
     (FBDATA.storyPlacements); read-only world stories gather behind one
     Affairs of the world entry. */
  function deedStoryPlan(s, sections) {
    if (!FB.stories || !FB.stories.placements) return { sections:{}, affairs:[], affairsSection:null };
    return FB.stories.placements(s, deedGroupingStyle(), sections.filter(function (section) {
      return section.type === 'deeds';
    }).map(function (section) { return section.id; }));
  }

  function deedStorySignature(plan) {
    return Object.keys(plan.sections).sort().map(function (id) {
      return id + ':' + plan.sections[id].map(function (entry) {
        return [entry.id, entry.title, entry.stage, entry.decision ? 1 : 0,
          entry.progress ? entry.progress.done : ''].join('/');
      }).join(',');
    }).join('|') + '#' + plan.affairsSection + ':' + plan.affairs.length;
  }

  function deedStoryCount(plan, id) {
    return (plan.sections[id] || []).length + (plan.affairsSection === id ? 1 : 0);
  }

  // Goals report progress; a choice of setting one aside is not a waiting decision.
  function deedStoryWaiting(entry) {
    return !!(entry.decision && !entry.progress);
  }

  function refreshDeedPanelShortcuts() {
    const box = $('tab-actions');
    if (!box) return;
    const headers = box.querySelectorAll('[data-action-section]');
    let activeFound = false;
    for (let i = 0; i < headers.length; i++) {
      const active = headers[i].getAttribute('data-action-section') ===
        activeActionSection;
      headers[i].classList.toggle('deed-section-active', active);
      if (active) {
        activeFound = true;
        headers[i].setAttribute('aria-current', 'true');
      } else {
        headers[i].removeAttribute('aria-current');
      }
    }
    if (activeActionSection && !activeFound) activeActionSection = null;
    const globalHints = box.querySelectorAll('.action-keyhint');
    for (let i = 0; i < globalHints.length; i++) {
      const conflicts = activeActionSection && DEED_ITEM_KEYS.indexOf(
        globalHints[i].textContent.toLocaleLowerCase()) >= 0;
      /* Once a section is active, its compact grid wins over overlapping
         configured bindings. Hide badges that cannot currently fire. */
      globalHints[i].classList.toggle('hidden', !!conflicts);
    }
    const oldHints = box.querySelectorAll('.deed-item-keyhint');
    for (let i = 0; i < oldHints.length; i++) {
      oldHints[i].parentNode.removeChild(oldHints[i]);
    }
    if (FB.isTouch || !activeActionSection) return;
    const buttons = actionSectionButtons(box, activeActionSection);
    for (let i = 0; i < buttons.length && i < DEED_ITEM_KEYS.length * 2; i++) {
      buttons[i].insertAdjacentHTML('afterbegin', deedItemHintFor(i));
    }
  }

  function setActiveActionSection(id) {
    /* Item hotkeys click a control in the section that is already active.
       Avoid removing and recreating all nine badges before the action's own
       ordinary UI refresh. */
    if (activeActionSection === id) return;
    activeActionSection = id;
    refreshDeedPanelShortcuts();
  }

  UI.activateDeedSection = function (index) {
    const groups = deedActionGroups();
    if (index < 0 || index >= groups.length) return false;
    const box = $('tab-actions');
    if (!box) return true;
    const id = groups[index].id;
    const header = box.querySelector('[data-action-section="' + id + '"]');
    if (!header) return true;
    const repeatToggles = !!(FB.game && FB.game.uiPrefs &&
      FB.game.uiPrefs.repeatDeedSectionHotkeys);
    if (header.getAttribute('aria-expanded') === 'false' ||
        (repeatToggles && activeActionSection === id)) {
      header.click();
    } else {
      setActiveActionSection(id);
    }
    header.scrollIntoView({ block:'start' });
    header.focus({ preventScroll:true });
    return true;
  };

  /* Onboarding can teach a deed only if its real section is open and the
     control is on screen. Keep this routing inside the Deeds panel, which
     owns its grouping and retained disclosure state. */
  UI.revealDeedAction = function (id, options) {
    const action = FB.deeds.action(id);
    if (!action) return false;
    const group = deedGroupForAction(action);
    if (options && options.preserveMounted) {
      if (SH.activeTab !== 'actions' || document.body.classList.contains('showself')) {
        // This notice owns the pause; closing the drawer must not resume time.
        selfDrawerResumePlay = false;
        setTab('actions', { reuse:true });
      }
      const toggle = document.querySelector('#tab-actions [data-action-group="' + group + '"]');
      if (!toggle) return false; // wait for the normal catalogue shape refresh
      if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
    } else {
      actionGroupsOpen[group] = true;
      activeActionSection = group;
      setTab('actions', { history:false });
    }
    const target = document.querySelector(
      '#tab-actions [data-action-id="' + id + '"]');
    if (!target) return false;
    target.scrollIntoView({ block:'center' });
    // A tab switch can hide the previous control. Keep focus visible in that case.
    const focused = document.activeElement;
    if (options && options.preserveMounted && focused &&
        focused !== document.body && !focused.getClientRects().length) {
      target.focus({ preventScroll:true });
    }
    return true;
  };

  /* The same routing for a daily focus row: open the focus section of Deeds
     and bring the focus on screen (what-now nudges point at it). */
  UI.revealFocusChoice = function (id) {
    const group = focusSectionId();
    if (!group) return false;
    actionGroupsOpen[group] = true;
    activeActionSection = group;
    setTab('actions', { history:false });
    const target = document.querySelector('#tab-actions [data-focus-id="' + id + '"]');
    if (!target) return false;
    target.scrollIntoView({ block:'center' });
    return true;
  };

  UI.revealTutorialGuidance = function () {
    setTab('actions', { history:false });
    const target = document.querySelector('#tutorial-guidance');
    if (!target) return false;
    target.scrollIntoView({ block:'start' });
    return true;
  };

  UI.runDeedItemShortcut = function (key, run, shift) {
    if (!activeActionSection) return false;
    const normalized = String(key || '').toLocaleLowerCase();
    let index = DEED_ITEM_KEYS.indexOf(normalized);
    if (index < 0) return false;
    if (shift) index += DEED_ITEM_KEYS.length;
    const box = $('tab-actions');
    const buttons = box ? actionSectionButtons(box, activeActionSection) : [];
    if (run !== false && index < buttons.length && !buttons[index].disabled) {
      UI._gmModalKey = (shift ? 'shift+' : '') + normalized;
      const actId = buttons[index].getAttribute('data-action-id');
      if (actId) {
        UI._gmModalAction = actId;
        UI._gmModalTarget = 'action:' + actId;
      }
      buttons[index].click();
    }
    return true;
  };

  function networkSectionButtons(box, id) {
    const section = box.querySelector('[data-list-section="' + id + '"]');
    const body = section && section.querySelector('.large-list-section-body');
    if (!body || body.hidden) return [];
    const candidates = body.querySelectorAll('[data-network-action]');
    return Array.prototype.filter.call(candidates, function (button) {
      let node = button;
      while (node && node !== body) {
        if (node.hidden) return false;
        node = node.parentElement;
      }
      return true;
    });
  }

  function refreshNetworkPanelShortcuts() {
    const box = $('tab-network');
    if (!box) return;
    const headings = box.querySelectorAll('[data-list-toggle]');
    let activeFound = false;
    for (let i = 0; i < headings.length; i++) {
      const active = headings[i].getAttribute('data-list-toggle') ===
        activeNetworkSection;
      headings[i].classList.toggle('network-section-active', active);
      if (active) {
        activeFound = true;
        headings[i].setAttribute('aria-current', 'true');
      } else {
        headings[i].removeAttribute('aria-current');
      }
    }
    if (activeNetworkSection && !activeFound) activeNetworkSection = null;
    const oldHints = box.querySelectorAll('.network-item-keyhint');
    for (let i = 0; i < oldHints.length; i++) {
      oldHints[i].parentNode.removeChild(oldHints[i]);
    }
    if (FB.isTouch || !activeNetworkSection) return;
    const buttons = networkSectionButtons(box, activeNetworkSection);
    for (let i = 0; i < buttons.length && i < DEED_ITEM_KEYS.length * 2; i++) {
      buttons[i].insertAdjacentHTML('afterbegin',
        deedItemHintFor(i).replace('deed-item-keyhint',
          'deed-item-keyhint network-item-keyhint'));
    }
  }

  function setActiveNetworkSection(id) {
    activeNetworkSection = id;
    refreshNetworkPanelShortcuts();
  }

  UI.activateNetworkSection = function (index) {
    if (index < 0 || index >= NETWORK_SECTIONS.length) return false;
    const box = $('tab-network');
    if (!box) return true;
    const id = NETWORK_SECTIONS[index];
    const heading = box.querySelector('[data-list-toggle="' + id + '"]');
    if (!heading) return true;
    if (heading.getAttribute('aria-expanded') === 'false' ||
        activeNetworkSection === id) {
      heading.click();
    } else {
      setActiveNetworkSection(id);
    }
    heading.scrollIntoView({ block:'start' });
    heading.focus({ preventScroll:true });
    return true;
  };

  UI.runNetworkItemShortcut = function (key, run, shift) {
    if (!activeNetworkSection) return false;
    const normalized = String(key || '').toLocaleLowerCase();
    let index = DEED_ITEM_KEYS.indexOf(normalized);
    if (index < 0) return false;
    if (shift) index += DEED_ITEM_KEYS.length;
    const box = $('tab-network');
    const buttons = box ? networkSectionButtons(box, activeNetworkSection) : [];
    if (run !== false && index < buttons.length && !buttons[index].disabled) {
      UI._gmModalKey = (shift ? 'shift+' : '') + normalized;
      UI._gmModalAction = null;
      UI._gmModalTarget = null;
      buttons[index].click();
    }
    return true;
  };

  function shortcutTargetDefinition(target) {
    const s = FB.state;
    if (target.indexOf('action:') === 0) {
      const id = target.slice(7);
      let action = null;
      for (const candidate of FB.instants || []) {
        if (candidate.id === id && !candidate.compatibilityAlias) {
          action = candidate;
          break;
        }
      }
      if (!action) return null;
      return {
        kind:'action', id:id, definition:action,
        label:s ? actionLabel(s, id, action) : FB.T(action.label)
      };
    }
    if (target.indexOf('focus-family:') === 0) {
      const family = target.slice(13);
      return {
        kind:'focus-family', id:family,
        label:shortcutFamilyLabel(family)
      };
    }
    if (target.indexOf('focus:') === 0) {
      const id = target.slice(6);
      let focus = null;
      for (const candidate of FB.focuses || []) {
        if (candidate.id === id) { focus = candidate; break; }
      }
      if (!focus) return null;
      return {
        kind:'focus', id:id, definition:focus,
        label:s && FB.focusLabel ? FB.focusLabel(s, focus) : FB.T(focus.label)
      };
    }
    return null;
  }

  function actionShortcutStatus(target) {
    const definition = shortcutTargetDefinition(target);
    const s = FB.state;
    if (!definition) {
      return {
        available:false,
        label:FB.T('Unavailable saved action'),
        reason:FB.T('This saved action no longer exists. Edit or reset the binding in Settings.')
      };
    }
    if (!s || !s.player) {
      return {
        available:false, label:definition.label,
        reason:FB.T('Start or load a game before using this shortcut.')
      };
    }
    if (definition.kind === 'action') {
      let listed = null;
      for (const item of FB.listInstants(s)) {
        if (item.a.id === definition.id) {
          listed = item;
          break;
        }
      }
      if (!listed) {
        return {
          available:false, label:definition.label,
          reason:FB.T('This action is not available in your current role or situation.')
        };
      }
      return {
        available:!!listed.can, label:definition.label,
        reason:listed.can ? '' : FB.translateKnown(listed.reason),
        run:function () { FB.runInstant(FB.state, definition.id); }
      };
    }
    const shown = FB.listFocuses(s);
    let selected = null;
    for (const focus of shown) {
      if ((definition.kind === 'focus' && focus.id === definition.id) ||
          (definition.kind === 'focus-family' &&
            focus.shortcutFamily === definition.id)) {
        selected = focus;
        break;
      }
    }
    if (!selected) {
      return {
        available:false, label:definition.label,
        reason:FB.T('No focus in this binding is available in your current role or situation.')
      };
    }
    const label = definition.kind === 'focus-family'
      ? FB.T('{family}: {focus}', {
        family:definition.label,
        focus:FB.focusLabel ? FB.focusLabel(s, selected) :
          dt(s, 'focus', selected.id, selected, 'label')
      }) : definition.label;
    return {
      available:true, label:label, reason:'',
      run:function () { FB.setFocus(FB.state, selected.id); }
    };
  }
  UI.actionShortcutStatus = actionShortcutStatus;
  UI.actionShortcutKeys = ACTION_SHORTCUT_KEYS.slice();
  UI.runActionShortcut = function (key) {
    const normalized = String(key || '').toLocaleLowerCase();
    if (ACTION_SHORTCUT_KEYS.indexOf(normalized) < 0) return false;
    const target = shortcutBindings()[normalized];
    if (!target) return false;
    const status = actionShortcutStatus(target);
    if (!status.available || !status.run) {
      UI.toast(FB.T('{action} — {reason}', {
        action:status.label, reason:status.reason
      }));
      return true;
    }
    UI._gmModalKey = normalized;
    UI._gmModalTarget = target;
    if (target.indexOf('action:') === 0) {
      UI._gmModalAction = target.slice(7);
    }
    status.run();
    return true;
  };

  function currentFocusDef(s) {
    for (const focus of FB.focuses) {
      if (focus.id === s.player.focus) return focus;
    }
    return null;
  }

  function personalAttentionCommitmentText(s) {
    const target = FB.socialAttentionTarget(s);
    const capacity = FB.socialAttentionCapacity();
    const rate = FB.socialAttentionDailyOpinion();
    if (!target) {
      return FB.T('0/{capacity} assigned · +{rate} Standing/day when assigned', {
        capacity:capacity, rate:rate
      });
    }
    const days = FB.socialAttentionDaysToThreshold(s, target);
    const threshold = FB.socialAttentionStandingThreshold
      ? FB.socialAttentionStandingThreshold(s, target)
      : FB.relationshipOpinionThreshold();
    const progress = days === null
      ? FB.T('not advancing toward +{threshold}', { threshold:threshold })
      : (days
        ? FB.T('{days} days to +{threshold}', {
          days:days, threshold:threshold
        })
        : FB.T('ready at +{threshold}', { threshold:threshold }));
    const params = {
      name:FB.fullName(target),
      standing:standingValue(FB.standingOf(s, {
        kind:'character', id:target.id
      })),
      progress:progress
    };
    const presence = FB.socialAttentionPresence(s, target);
    if (presence.status === 'on-road') {
      return FB.T('{name} · Standing {standing} · {progress} · paused while on the road',
        params);
    }
    if (presence.status === 'remote') {
      const residence = presence.residenceId && FB.world.byId[presence.residenceId];
      params.province = residence ? residence.name : FB.T('another county');
      return FB.T(
        '{name} · Standing {standing} · {progress} · paused—target is in {province}',
        params);
    }
    return FB.T('{name} · Standing {standing} · {progress}', params);
  }

  function politicalAttentionCommitmentText(s, capacity) {
    const assigned = FB.foreignPolicyAssignments(s);
    const assignments = assigned.map(function (rid) {
      const r = s.realms[rid];
      return FB.T('{realm} {direction}', {
        realm:r ? r.name : rid,
        direction:FB.foreignPolicyStance(s, rid) > 0 ? '↑' : '↓'
      });
    }).join(' · ');
    return assignments
      ? FB.T('{used}/{capacity} assigned · {assignments}', {
        used:assigned.length, capacity:capacity, assignments:assignments
      })
      : FB.T('0/{capacity} assigned · no active directions', {
        capacity:capacity
      });
  }

  function researchCommitmentText(s) {
    const rid = FB.techRealmId(s);
    const realm = s.realms[rid];
    const record = FB.realmTechRecord(s, rid);
    const slots = FB.techSlotCount(s, rid);
    const projects = record.active.map(function (id) {
      const def = FBDATA.tech[id];
      return def ? dt(s, 'tech', id, def, 'name') : id;
    }).join(', ');
    let policy;
    if (rid === 'player' && FB.isPlayerSovereign(s)) {
      policy = FB.game.auto && FB.game.auto.research
        ? SH.techAutomationModeName(FB.game.auto.researchMode)
        : FB.T('Manual selection');
    } else {
      policy = FB.T('Directed by {realm}', {
        realm:realm ? realm.name : FB.T('the sovereign')
      });
    }
    return projects
      ? FB.T('{used}/{slots} slots · {projects} · policy: {policy}', {
        used:record.active.length, slots:slots, projects:projects, policy:policy
      })
      : FB.T('0/{slots} slots occupied · policy: {policy}', {
        slots:slots, policy:policy
      });
  }

  function householdWorkActivity(s) {
    const rows = {};
    function add(c, text) {
      if (!c || c.dead) return;
      if (!rows[c.id]) rows[c.id] = { character:c, meta:[] };
      rows[c.id].meta.push(text);
    }
    const focus = currentFocusDef(s);
    if (focus) add(s.chars[s.player.charId], FB.T('{work}: {status}', {
      work:FB.focusLabel(s, focus),
      status:s.player.travel ? FB.T('Paused while traveling') : FB.T('Active daily focus')
    }));
    const assigned = {};
    for (const e of FB.enterpriseList(s)) {
      const active = FB.enterpriseOperationalWorkerIds(s, e);
      const def = FBDATA.enterprises[e.type];
      for (const id of FB.enterpriseWorkerIds(e)) {
        assigned[id] = true;
        add(s.chars[id], FB.T('{work}: {status}', {
          work:def ? dt(s, 'enterprise', e.type, def, 'name') : e.type,
          status:s.player.travel && id === s.player.charId
            ? FB.T('Paused while traveling')
            : active.indexOf(id) < 0 ? FB.T('Unavailable for staffing')
              : FB.enterpriseFullyStaffed(s, e)
                ? FB.T('Staffing continues') : FB.T('Assigned; business inactive')
        }));
      }
    }
    for (const c of FB.householdMembers(s)) {
      if (c.id === s.player.charId || assigned[c.id]) continue;
      const career = FB.careerOf(s, c);
      if (!career || !career.chosen) continue;
      const def = FBDATA.careers[career.profession];
      if (!def || !(career.rank === 'master' ? def.masterWage : def.wage)) continue;
      const away = FB.householdParties && FB.householdParties.journeys &&
        FB.householdParties.journeys.away(s, c.id);
      if (away || FB.ageOf(c, s.date.year) < 16 || career.rank === 'apprentice') continue;
      add(c, FB.T('{work}: household livelihood continues', {
        work:FB.careerTitle(s, c)
      }));
    }
    for (const office of FB.retainerRecords(s).concat(FB.familyOfficeRecords(s))) {
      const c = s.chars[office.charId];
      if (!c || FB.characterResidence(s, c) !== s.player.provinceId) continue;
      add(c, FB.T('{work}: household duty continues', { work:positionName(s, office.office) }));
    }
    for (const labor of FB.enterpriseLaborRecords(s)) {
      add(s.chars[labor.charId], FB.T('Wage contract: {money:pay}/season', { pay:labor.pay }));
    }
    return rows;
  }

  function travelCommitmentText(s, travel) {
    const here = FB.world.byId[travel.currentId];
    const destination = FB.world.byId[travel.destinationId];
    const def = FBDATA.travelPurposes[travel.purpose];
    const purposeName = def
      ? dt(s, 'travelPurpose', travel.purpose, def, 'name') : travel.purpose;
    const phase = travel.phase === 'outbound' ? FB.T('outbound')
      : (travel.phase === 'return' ? FB.T('returning home')
        : FB.T('at the destination'));
    const days = travel.remainingRoute && travel.remainingRoute.length
      ? travel.legDaysLeft +
        FB.travelRouteUnits(travel.remainingRoute[0],travel.remainingRoute.slice(1)) * travel.legDays
      : 0;
    let status = FB.T('{purpose} · {phase} · {location} → {destination}', {
      purpose:purposeName,
      phase:phase,
      location:here ? here.name : '?',
      destination:destination ? destination.name : '?'
    });
    if (days) {
      status += ' · ' + FB.T('{days} travel days remain', { days:days });
    } else if (travel.phase === 'arrived' && FB.travelStayDays) {
      const stayed = FB.travelStayDays(s);
      status += ' · ' + (FB.travelPurposeKind(travel.purpose) === 'relationship'
        ? FB.T('{days} days into the visit', { days:stayed })
        : (FB.station.isLanded(s.player, s)
          ? FB.T('{days} days in guest residence', { days:stayed })
          : FB.T('{days} days living and working here', { days:stayed })));
    }
    const wanted = travel.wantedItem ? FB.itemBaseName(s, travel.wantedItem) : '';
    if (wanted) status += ' · ' + FB.T('to buy: {item}', { item:wanted });
    if (travel.venture) {
      status += ' · ' + (travel.venture.status === 'resolved'
        ? FB.T('venture settled: {money:payout} returned', {
          payout:travel.venture.payout || 0
        })
        : (travel.venture.status === 'cancelled'
          ? FB.T('accompanied venture cancelled')
          : FB.T('{money:stake} accompanied venture at risk', {
            stake:travel.venture.stake
          })));
    }
    if (travel.returnVenture) {
      const rGood = FBDATA.marketGoods[travel.returnVenture.goodId];
      const rGoodName = rGood
        ? dt(s, 'marketGood', travel.returnVenture.goodId, rGood, 'name')
        : travel.returnVenture.goodId;
      status += ' · ' + (travel.returnVenture.status === 'resolved'
        ? FB.T('return cargo sold: {money:payout}', {
          payout:travel.returnVenture.payout || 0
        })
        : (travel.returnVenture.status === 'cancelled'
          ? FB.T('return cargo cancelled')
          : FB.T('return cargo: {quantity} units of {good}', {
            quantity:Math.round(travel.returnVenture.quantity * 10) / 10,
            good:rGoodName
          })));
    }
    /* A frontier withdrawal shows its gateway, work milestones, residence
       progress, and whether the permanent homestead is available yet. */
    if (FB.travelPurposeKind(travel.purpose) === 'frontier' && FB.frontierStatus) {
      const frontier = FB.frontierStatus(s);
      if (frontier) {
        status += ' · ' + FB.T('gateway: {gateway}', {
          gateway:frontier.gatewayName
        });
        status += ' · ' + FB.T('frontier work {done}/{needed}', {
          done:frontier.milestones, needed:frontier.milestonesRequired
        });
        if (travel.phase === 'arrived') {
          status += ' · ' + (frontier.settlementReady
            ? FB.T('the homestead can be made permanent')
            : FB.T('residence {days}/{required} days', {
              days:Math.min(frontier.stayDays, frontier.residenceRequired),
              required:frontier.residenceRequired
            }));
        }
      }
    }
    return status;
  }

  function financeCommitmentText(s) {
    const economy = FB.ensureEconomy ? FB.ensureEconomy(s) : null;
    const loans = FB.financeActiveLoans ? FB.financeActiveLoans(s, economy) : [];
    const partnerships = FB.financeActivePartnerships
      ? FB.financeActivePartnerships(s, economy) : [];
    const ventures = FB.financeActiveTradeVentures
      ? FB.financeActiveTradeVentures(s, economy) : [];
    const parts = [];
    if (loans.length) {
      parts.push(FB.T('Loans: {count}', { count:loans.length }));
    }
    if (partnerships.length) {
      parts.push(FB.T('Backed ventures: {count}', {
        count:partnerships.length
      }));
    }
    if (ventures.length) {
      parts.push(FB.T('Dispatched ventures: {count}', { count:ventures.length }));
    }
    return parts.join(' · ');
  }

  function ongoingCommitmentRow(options) {
    const opts = options || {};
    const tag = opts.disabled ? 'div' : 'button';
    return '<' + tag +
      (opts.disabled ? '' : ' type="button"') +
      ' class="ongoing-commitment-row' +
      (opts.disabled ? ' disabled' : '') + '" data-commitment="' +
      esc(opts.id) + '"' +
      (opts.disabled ? ' aria-disabled="true"' : '') + '>' +
      '<span class="ongoing-commitment-icon" aria-hidden="true">' +
      esc(opts.icon) + '</span><span class="ongoing-commitment-copy"><b>' +
      esc(opts.label) + '</b><small>' + esc(opts.status) + '</small></span>' +
      '<span class="ongoing-commitment-edit">' + esc(opts.action) +
      '</span></' + tag + '>';
  }

  function ongoingCommitmentsHtml(s) {
    /* Serfs keep almost none of these levers (no travel, no research say,
       no political attention), so the whole section stays out of their way. */
    if (FB.station.isSerf(s.player, s)) return '';
    const focus = currentFocusDef(s);
    const travel = s.player.travel;
    const attentionTarget = FB.socialAttentionTarget(s);
    const attentionCapacity = FB.politicalAttentionCapacity(s);
    const finance = financeCommitmentText(s);
    const hostilePlot = s.player.plot && FBDATA.plots[s.player.plot.id] &&
      FBDATA.plots[s.player.plot.id].hostile ? s.player.plot : null;
    const intrigueCaptive = FB.intrigueCaptiveOf
      ? FB.intrigueCaptiveOf(s, s.player.charId) : null;
    const intrigueCaptured = FB.intrigueCaptivityOf
      ? FB.intrigueCaptivityOf(s, s.player.charId) : null;
    const intrigueLeverage = FB.intrigueLeverageOf
      ? FB.intrigueLeverageOf(s, s.player.charId) : null;
    const collapsed = !!(FB.game.uiPrefs &&
      FB.game.uiPrefs.commitmentsCollapsed);
    let h = '<section class="ongoing-commitments' +
      (collapsed ? ' collapsed' : '') +
      '" id="ongoing-commitments" ' +
      'aria-labelledby="ongoing-commitments-title"><div class="ongoing-commitments-head">' +
      '<h3 id="ongoing-commitments-title"><button type="button" ' +
      'class="ongoing-commitments-toggle" id="ongoing-commitments-toggle" ' +
      'aria-expanded="' + (collapsed ? 'false' : 'true') + '" ' +
      'aria-controls="ongoing-commitment-list"><span>' +
      esc(FB.T('Ongoing commitments')) +
      '</span><span aria-hidden="true">' + (collapsed ? '▸' : '▾') +
      '</span></button></h3>' + (collapsed
        ? '</div><div class="ongoing-commitment-list" ' +
          'id="ongoing-commitment-list" hidden></div></section>'
        :
        '<p>' + esc(FB.T(
          'These assignments keep their own capacities, rules, and consequences.')) +
        '</p></div><div class="ongoing-commitment-list" ' +
        'id="ongoing-commitment-list">');
    if (collapsed) return h;
    h += ongoingCommitmentRow({
      id:'focus',
      icon:'◉',
      label:FB.T('Daily focus'),
      status:focus
        ? (FB.focusLabel ? FB.focusLabel(s, focus) :
          dt(s, 'focus', focus.id, focus, 'label')) +
          (travel ? ' · ' + FB.T('paused while traveling') : '')
        : FB.T('No focus selected'),
      action:travel ? FB.T('Paused') : FB.T('Change…'),
      disabled:!!travel
    });
    const founding = FB.settlementFoundingStatus(s);
    if (founding) h += ongoingCommitmentRow({
      id:'founding', icon:'+', label:FB.T('Settlement charter'),
      status:founding.reason || FB.T('Ready to establish'), action:FB.T('Review')
    });
    if (hostilePlot || intrigueCaptive || intrigueCaptured || intrigueLeverage) {
      const intrigueParts = [];
      if (hostilePlot) {
        const hostileDef = FBDATA.plots[hostilePlot.id];
        intrigueParts.push(FB.T('{plot}: {power}/{needed}', {
          plot:dt(s, 'plot', hostilePlot.id, hostileDef, 'name'),
          power:Math.floor(hostilePlot.power), needed:hostileDef.need
        }));
      }
      if (intrigueCaptive) intrigueParts.push(FB.T('one captive'));
      if (intrigueCaptured) intrigueParts.push(FB.T('you are captive'));
      if (intrigueLeverage) intrigueParts.push(FB.T('one leverage record'));
      h += ongoingCommitmentRow({
        id:'intrigue', icon:'🕸', label:FB.T('Intrigue affairs'),
        status:intrigueParts.join(' · '), action:FB.T('Review…')
      });
    }
    h += ongoingCommitmentRow({
      id:'personal-attention',
      icon:'🤝',
      label:FB.T('Personal attention'),
      status:personalAttentionCommitmentText(s),
      action:attentionTarget ? FB.T('Review…') : FB.T('Choose…')
    });
    if (attentionCapacity) {
      h += ongoingCommitmentRow({
        id:'political-attention',
        icon:'🕊',
        label:FB.T('Political attention'),
        status:politicalAttentionCommitmentText(s, attentionCapacity),
        action:FB.T('Manage…')
      });
    }
    if (FB.techUiRelevant(s) && FB.techRealmId(s) === 'player' &&
        FB.isPlayerSovereign(s)) {
      h += ongoingCommitmentRow({
        id:'research',
        icon:'💡',
        label:FB.T('National research'),
        status:researchCommitmentText(s),
        action:FB.T('Manage…')
      });
    }
    if (travel) {
      h += ongoingCommitmentRow({
        id:'travel',
        icon:'🧭',
        label:FB.T('Travel'),
        status:travelCommitmentText(s, travel),
        action:travel.phase === 'return' ? FB.T('In progress') : FB.T('Options…'),
        disabled:travel.phase === 'return'
      });
      const work = householdWorkActivity(s);
      h += '<div data-travel-household-work><h4>' + esc(FB.T('Household work')) +
        '</h4><p>' + esc(FB.T(
          'Travel pauses your daily focus and your enterprise labor. Resident assignments, property and wage contracts remain in place.')) + '</p>';
      for (const id in work) {
        h += reviewPersonHtml(work[id].character, work[id].meta.join(' · '));
      }
      h += '</div>';
    }
    if (finance) {
      h += ongoingCommitmentRow({
        id:'finance',
        icon:'📜',
        label:FB.T('Financial contracts'),
        status:finance,
        action:FB.T('Review…')
      });
    }
    return h + '</div></section>';
  }
  UI.ongoingCommitmentsHtml = ongoingCommitmentsHtml;

  /* Tab nudge badges: a gold dot on the tab holding the next unfinished
     beginner lesson (Deeds until the first deed, Kin until the first
     look), and on Play once a Daily Focus is chosen until time first flows.
     Pure state reads; the CSS dot carries no meaning on its own. */
  function updateTabNudges(s) {
    const on = !!(s && FB.tutorialActive && FB.tutorialActive(s) &&
      (!FB.game.uiPrefs || !FB.game.uiPrefs.hideBeginnerHints));
    const flags = (s && s.player && s.player.flags) || {};
    const deedsTab = document.querySelector('#sidetabs .tab[data-tab="actions"]');
    if (deedsTab) deedsTab.classList.toggle('nudge', !!(on && !flags.tut_deed));
    const play = $('btn-endturn');
    if (play) play.classList.toggle('nudge', !!(on && flags.tut_focus && !flags.tut_unpause));
    const kinTab = document.querySelector('#lefttabs .tab[data-tab="family"]');
    if (kinTab) kinTab.classList.toggle('nudge', !!(on &&
      flags.tut_track_first_steps && !flags.tut_family_established &&
      !flags.tut_kin_tab));
  }

  function renderTab(name, reuse) {
    const render = name === 'char' ? renderChar : name === 'family' ? renderFamily :
      name === 'actions' ? renderActions : name === 'prov' ? renderProv :
      name === 'network' ? renderNetwork : renderLog;
    if (FB.loadTiming) return FB.loadTiming.measure('Render panel: ' + name,render,null,name === 'actions' ? [reuse] : []);
    return name === 'actions' ? render(reuse) : render();
  }

  function renderActiveTab(options) {
    /* The game chrome can be shown with no life behind it (title-screen and
       soundtrack harnesses drive it directly): every tab render dereferences
       the state, so with none there is nothing to paint. */
    if (!FB.state) return;
    const liveTick = !!(options && options.liveTick);
    if (FB.game && FB.game.observe) { // a watcher needs only the land and the chronicle
      if (!liveTick || SH.activeTab === 'log') {
        renderTab(SH.activeTab === 'prov' ? 'prov' : 'log');
      } else refreshLiveCountyWeather();
      return;
    }
    /* Natural days change the lightweight topbar immediately. Retain all
       calculation-heavy panel trees until an exact/player-driven refresh.
       Chronicle appends only new entries; Deeds uses a bounded status-only
       pass that leaves its catalogue and listeners mounted. */
    if (liveTick) {
      refreshLiveWarValues();
      refreshLiveSelfValues();
      refreshLiveKinValues();
      refreshLiveCountyWeather();
      if (SH.activeTab === 'actions') refreshVisibleDeedStatuses();
      else if (SH.activeTab === 'log') renderLog();
      updateTabNudges(FB.state);
      refreshRecurringDeedAlerts();
      return;
    }
    // on phones Self/Kin is a closed drawer most of the time (display:none →
    // offsetParent null): skip its rebuild and portrait repaints while it
    // cannot be seen — setTab renders it the moment it opens
    if ($('leftbody').offsetParent !== null) {
      renderTab(activeLeftTab);
    }
    const visibleDeeds = renderTab(SH.activeTab);
    updateTabNudges(FB.state);
    refreshRecurringDeedAlerts(SH.activeTab === 'actions' ? visibleDeeds : null);
  }

  function renderDeedsWarCard(s) {
    if (UI.campaignsHtml) return UI.campaignsHtml(s);
    const w = s.player && s.player.war;
    if (!w) return '';
    const en = s.realms[w.enemy];
    const enemyName = en ? en.name : (w.enemy || '?');
    const wins = w.wins || 0;
    const losses = w.losses || 0;
    const battleOdds = Math.round(FB.namedChance(s, 'war_battle') * 100);

    const feedback = FB.warFeedback ? FB.warFeedback(s) : null;
    const pHost = FB.playerHost ? FB.playerHost(s) : null;
    const muster = FB.playerMusterPreview ? FB.playerMusterPreview(s) : null;
    const men = pHost ? pHost.men : (muster ? muster.men : FB.playerLevy(s));
    const conditionPct = Math.round((w.strength || 1) * 100);
    const hostPlace = pHost ? (FB.world.byId[pHost.at] ? FB.world.byId[pHost.at].name : '?') : FB.T('Not yet mustered');

    const supplyInfo = (pHost && FB.hostSupplyStatus) ? FB.hostSupplyStatus(s, pHost) : null;
    const supplyStatus = supplyInfo
      ? (supplyInfo.status === 'starving' ? FB.T('Starving') : (supplyInfo.status === 'low' ? FB.T('Low') : FB.T('Good')))
      : FB.T('Good');
    const supplyPct = supplyInfo ? Math.round(supplyInfo.supply) : 100;
    const selectedHostUpkeep = FB.playerHostUpkeepParts ? FB.playerHostUpkeepParts(s) : null;
    let supplyUpkeepLine = FB.T('🥖 {status} ({pct}%)', { status: supplyStatus, pct: supplyPct });
    if (selectedHostUpkeep) {
      supplyUpkeepLine += ' · ' + FB.T('💰 {money:amount}/season', { amount: SH.financeAmount(selectedHostUpkeep.total) });
    }

    const hostLine = FB.T('~{men} ({condition}%) · 🚩 {place}', {
      men: menText(s, men), condition: conditionPct, place: hostPlace
    });

    const pinned = pHost && FB.fortPinnedStatus ? FB.fortPinnedStatus(s, pHost) : null;
    let oddsLine = FB.T('🎯 ~{odds}% chance', { odds: battleOdds });
    if (pinned) {
      oddsLine += ' · ' + FB.T('⛓ Pinned by {fort}', { fort: pinned.name });
    }

    // Build the detailed breakdown for Tooltip / Mobile Disclosure
    let detailsHtml = '';

    // 1. Host condition & unit composition
    detailsHtml += '<div class="land-section-title">' + esc(FB.T('Host & Units')) + '</div>';
    detailsHtml += '<div>' + esc(FB.T('Your host: ~{men} at {condition}% condition', {
      men: menText(s, men), condition: conditionPct
    })) + '</div>';
    if (pHost && pHost.units && FB.unitClassParts) {
      const parts = FB.unitClassParts(s, pHost.units);
      if (parts.length) {
        detailsHtml += '<div>' + esc(parts.join(' · ')) + '</div>';
      }
    }
    if (w.mercCos) {
      detailsHtml += '<div>' + esc(FB.T('{count} mercenary companies hired', { count: w.mercCos })) + '</div>';
    }

    // 2. Battle record & Campaign losses
    if (feedback) {
      detailsHtml += '<div class="land-section-title" style="margin-top:8px">' + esc(FB.T('Battle & Campaign Record')) + '</div>';
      detailsHtml += '<div>' + esc(FB.warBattleRecordText(s, feedback)) + '</div>';
      detailsHtml += '<div>' + esc(FB.warLossesText(s, feedback)) + '</div>';
      const effectText = FB.warEffectsText(s, feedback);
      if (effectText) detailsHtml += '<div>' + esc(effectText) + '</div>';
      detailsHtml += '<div class="war-detail-note">' +
        esc(FB.T('Campaign condition, leadership, and refits tilt every field battle; live troop totals change only when a loss names the host.')) + '</div>';
    }

    // 3. Logistics & Supply
    detailsHtml += '<div class="land-section-title" style="margin-top:8px">' + esc(FB.T('Logistics & Supply')) + '</div>';
    if (supplyInfo) {
      if (supplyInfo.status === 'starving') {
        detailsHtml += '<div>🥀 ' + esc(FB.T('Starving — supplies are gone and hunger thins its ranks daily.')) + '</div>';
      } else if (supplyInfo.status === 'low') {
        detailsHtml += '<div>🥖 ' + esc(FB.T('Low on supplies — seek a stocked market before starvation.')) + '</div>';
      } else {
        detailsHtml += '<div>🥖 ' + esc(FB.T('Local provisions feed the host; shortages consume its carried reserve.')) + '</div>';
      }
    }
    if (feedback) {
      detailsHtml += '<div>' + esc(FB.warUpkeepText(s, feedback)) + '</div>';
    } else if (selectedHostUpkeep) {
      detailsHtml += '<div>💰 ' + esc(FB.T('Total seasonal logistics: {money:amount}', {
        amount: SH.financeAmount(selectedHostUpkeep.total)
      })) + '</div>';
    }

    // 4. Intelligence & Fortifications
    if (pinned || (FB.hostOf && w.enemy)) {
      detailsHtml += '<div class="land-section-title" style="margin-top:8px">' + esc(FB.T('Intelligence & Front')) + '</div>';
      if (pinned) {
        detailsHtml += '<div>⛓ ' + esc(FB.T('Pinned by {fort} at {place}; siege, retreat by the arrival road, or move into friendly land.', {
          fort: pinned.name, place: FB.world.byId[pinned.pid] ? FB.world.byId[pinned.pid].name : '?'
        })) + '</div>';
      }
      const enemyHost = FB.hostOf ? FB.hostOf(s, w.enemy) : null;
      if (enemyHost) {
        detailsHtml += '<div>⚔ ' + esc(FB.T('Their host: ~{men} at {place}', {
          men: menText(s, enemyHost.men),
          place: FB.world.byId[enemyHost.at] ? FB.world.byId[enemyHost.at].name : '?'
        })) + '</div>';
      }
    }

    // Card markup
    const enemyLink = '<button type="button" class="linklike" data-war-enemy="' + esc(w.enemy) +
      '" title="' + esc(FB.T('Highlight {realm} on map', { realm: enemyName })) + '">' +
      esc(enemyName) + '</button>';

    let cardHtml = '<section class="land-section war-card settcard" id="deeds-war-card">' +
      '<div class="settcard-head"><b>⚔ ' + FB.T('At War with {enemy}', { enemy: enemyLink }) + '</b>' +
      '<span class="settcard-actions">' +
      '<span style="font-size:var(--ui-label-size);color:var(--ui-accent-color);margin-right:6px">🏆 ' + esc(FB.T('{wins}W · {losses}L', { wins: wins, losses: losses })) + '</span>' +
      '<button type="button" class="btn small settcard-info" aria-expanded="false" aria-controls="deeds-war-details" title="' +
      esc(FB.T('Details')) + '" aria-label="' + esc(FB.T('Details')) + '">?</button>' +
      '</span></div>' +
      landKv('Your Host', esc(hostLine), true) +
      landKv('Supply & Upkeep', esc(supplyUpkeepLine)) +
      '<div data-host-provision="' + esc(pHost ? String(pHost.id) : '') + '">' +
      (pHost && FB.armyProvisionText ? esc(FB.armyProvisionText(s, pHost)) : '') + '</div>' +
      landKv('Battle Odds', esc(oddsLine)) +
      '<div data-war-siege="">' + siegeFeedbackHtml(s) + '</div>' +
      '<div data-war-recruitment>' + esc(recruitmentFeedback(s)) + '</div>' +
      '<div data-host-starvation="' + esc(pHost ? String(pHost.id) : '') + '">' +
      esc(starvationText(s, pHost)) + '</div>';

    if (pHost && (!pHost.path || !pHost.path.length) && !pHost.goal) {
      const marchHint = FB.isTouch
        ? FB.T('Tap troops, then tap a county to move.')
        : FB.T('Left-click troops, then left-click a county to move.');
      cardHtml += '<div class="hint">🚩 ' + esc(marchHint) + '</div>';
    }

    cardHtml += '<div class="settcard-details hidden" id="deeds-war-details">' + detailsHtml + '</div>';
    cardHtml += '</section>';

    return cardHtml;
  }

  function siegeFeedbackHtml(s, county) {
    const status = FB.warSiegeProjection && FB.warSiegeProjection(s, county);
    if (!status) return '';
    const province = FB.world.byId[status.pid];
    const blocker = status.blocker === 'occupied' ? FB.T('Occupied — awaiting peace') :
      status.blocker === 'absent' ? FB.T('No halted besiegers') :
      status.blocker === 'contested' ? FB.T('Contested ground') :
      status.blocker === 'shortage' ? FB.T('Needs {men} more men', { men:status.shortage }) :
      FB.T('Siege works advancing');
    const campaign = status.warId && FB.ordinaryWarById ? FB.ordinaryWarById(s, status.warId) : null;
    const objectives = UI.campaignObjectivesHtml ? UI.campaignObjectivesHtml(s, campaign) : '';
    return '<b>' + esc(FB.T('Siege objective: {province}', {
      province:province ? province.name : status.pid })) + '</b><div>' +
      '<progress max="100" value="' + status.percent + '" aria-label="' +
      esc(FB.T('Siege progress')) + '"></progress> ' + status.percent + '%</div><div>' +
      (status.blocker === 'occupied' ? '' :
        esc(FB.T('Next seasonal check in {time}', { time:SH.dayCountText(s, status.days) })) + ' · ') +
      esc(blocker) + '</div>' + objectives;
  }

  function recruitmentFeedback(s) {
    const preview = FB.playerMusterPreview && FB.playerMusterPreview(s);
    if (!preview) return '';
    const parts = [];
    if (preview.days) parts.push(FB.T('Primary host ready in {time}', { time:SH.dayCountText(s, preview.days) }));
    const detach = FB.musterDelay(s, 'player', true);
    if (detach) parts.push(FB.T('Detachment ready in {time}', { time:SH.dayCountText(s, detach) }));
    if (!preview.territory.rally) parts.push(FB.T('Recruitment blocked: no eligible rally county.'));
    else if (preview.territory.blocked.length) parts.push(FB.T(
      '{counties} cannot recruit while besieged or occupied.', { counties:countyCountText(s, preview.territory.blocked.length) }));
    return parts.join(' · ');
  }

  function starvationText(s, host) {
    const status = host && FB.hostSupplyStatus(s, host);
    return status && status.daysToAttrition !== null ? FB.T('Starvation in {days} days', {
      days:status.daysToAttrition }) : '';
  }

  function refreshLiveWarValues() {
    if (UI.refreshCampaigns) UI.refreshCampaigns();
    const s = FB.state;
    document.querySelectorAll('[data-war-siege]').forEach(function (node) {
      node.innerHTML = siegeFeedbackHtml(s, node.getAttribute('data-war-siege') || null);
    });
    document.querySelectorAll('[data-host-starvation]').forEach(function (node) {
      const id = node.getAttribute('data-host-starvation');
      const host = (s.armies || []).find(function (a) { return String(a.id) === id; });
      node.textContent = starvationText(s, host);
    });
    document.querySelectorAll('[data-host-provision]').forEach(function (node) {
      const id = node.getAttribute('data-host-provision');
      const host = (s.armies || []).find(function (a) { return String(a.id) === id; });
      node.textContent = host && FB.armyProvisionText ? FB.armyProvisionText(s, host) : '';
    });
    document.querySelectorAll('[data-host-weather]').forEach(function (node) {
      const id = node.getAttribute('data-host-weather');
      const text = hostWeatherText(s, (s.armies || []).find(function (a) { return String(a.id) === id; }));
      const value = node.querySelector('b');
      if (value.textContent !== text) value.textContent = text;
      node.classList.toggle('hidden', !text);
    });
    document.querySelectorAll('[data-host-outlook]').forEach(function (node) {
      const id = node.getAttribute('data-host-outlook');
      const host = (s.armies || []).find(function (a) { return String(a.id) === id; });
      const key = hostOutlookKey(s, host);
      if (node.getAttribute('data-outlook-key') === key) return;
      node.setAttribute('data-outlook-key', key);
      node.innerHTML = hostOutlookHtml(s, host);
    });
    document.querySelectorAll('[data-war-recruitment]').forEach(function (node) {
      node.textContent = recruitmentFeedback(s);
    });
  }

  let buildingSummaryObserver = null;
  function fitBuildingSummaries() {
    document.querySelectorAll('.bldsummary').forEach(function (summary) {
      const grid = summary.querySelector('.bldgrid');
      if (!grid) return;
      const header = grid.querySelector('.bldheaders');
      const available = grid.clientWidth;
      if (!available || summary._buildingFitWidth === available) return;
      summary._buildingFitWidth = available;
      if (!header) return;
      const scroller = $('sidebody'), scroll = scroller.scrollTop;
      // Measure the actual localized content, including counts and row padding.
      // Both presentations retain the same buttons and modal return targets.
      summary.style.setProperty('--building-columns',
        'repeat(' + header.children.length + ', max-content)');
      summary.classList.add('bldmeasuring');
      const widths = [];
      grid.querySelectorAll('.bldheaders, .bldprov').forEach(function (row) {
        const cells = row.querySelectorAll('.bldname, .bldcell');
        cells.forEach(function (cell, i) {
          widths[i] = Math.max(widths[i] || 0,
            Math.ceil(cell.getBoundingClientRect().width));
        });
      });
      const rowStyle = window.getComputedStyle(grid.querySelector('.bldprov'));
      const minimum = widths.reduce(function (sum, width) { return sum + width; }, 0) +
        parseFloat(rowStyle.paddingLeft) + parseFloat(rowStyle.paddingRight) +
        parseFloat(rowStyle.borderLeftWidth) + parseFloat(rowStyle.borderRightWidth) +
        (widths.length - 1) * parseFloat(rowStyle.columnGap);
      summary.style.setProperty('--building-columns', widths.map(function (width, i) {
        return i ? width + 'px' : 'minmax(' + width + 'px, 1fr)';
      }).join(' '));
      summary.classList.remove('bldmeasuring');
      summary.classList.toggle('bldmatrix', minimum <= available);
      scroller.scrollTop = scroll;
    });
  }

  function observeBuildingSummaries(box) {
    if (buildingSummaryObserver) buildingSummaryObserver.disconnect();
    fitBuildingSummaries();
    if (window.ResizeObserver) {
      if (!buildingSummaryObserver) {
        buildingSummaryObserver = new window.ResizeObserver(fitBuildingSummaries);
      }
      box.querySelectorAll('.bldsummary').forEach(function (summary) {
        buildingSummaryObserver.observe(summary);
      });
    }
  }
  window.addEventListener('resize', fitBuildingSummaries);

  function deedStaticSectionHtml(s, section) {
    let h = '';
    switch (section.type) {
    case 'tutorial': {
      if (FB.tutorialActive && FB.tutorialActive(s) &&
          (!FB.game.uiPrefs || !FB.game.uiPrefs.hideBeginnerHints)) {
        h += tutorialCardHtml(s);
      }
      break;
    }
    case 'commitments': {
      h += ongoingCommitmentsHtml(s);
      break;
    }
    case 'campaigns': {
      if (FB.station.isLanded(s.player, s)) {
        h += renderDeedsWarCard(s);
      }
      break;
    }
    case 'holy_campaign': {
      if (s.greatHolyWar && FB.playerGreatHolyWarCamp(s)) {
        const great = s.greatHolyWar;
        const greatName = FB.holyWarName(s, great.callingReligion);
        const greatKingdom = FBDATA.kingdoms[great.targetKingdom];
        let greatStatus;
        if (great.phase === 'preparation') {
          greatStatus = FB.T('{days} gathering days remain', {
            days:Math.max(0, great.launchTurn - s.turn)
          });
        } else if (great.phase === 'active') {
          greatStatus = FB.T('resolve {resolve} · {days} days before the deadline', {
            resolve:great.resolve,
            days:Math.max(0, great.deadlineTurn - s.turn)
          });
        } else {
          greatStatus = FB.T('settlement council awaits');
        }
        h += '<div class="progressnote warnote">' + esc(FB.T(
          '📯 {campaign} for {kingdom} · {status}', {
            campaign:greatName,
            kingdom:greatKingdom ? greatKingdom.name : great.targetKingdom,
            status:greatStatus
          })) + '</div>';
      }
      break;
    }
    case 'household_summary': {
      const hl = FB.holdingList(s);
      if (hl.length) {
        const hg = FB.holdingBonus(s, 'gold');
        h += '<div class="progressnote">🏠 ' + hl.map(function (id) {
          const d = FBDATA.holdings[id];
          return d ? d.icon : '?';
        }).join('') + (hg ? ' · ' + esc(FB.T('+{money:amount}/season',
          { amount: Math.round(hg * 10) / 10 })) : '') + '</div>';
      }
      const land = FB.landPlots(s);
      if (land.length) {
        const cluster = FB.largestLandCluster(s);
        h += '<div class="progressnote">' + esc(FB.T(
          '🌾 {plots} land plots · largest holding {cluster}/{needed} at {settlement} · +{money:gold}/season',
          {
            plots:land.length,
            cluster:cluster ? cluster.count : 0,
            needed:FBDATA.balance.manorPlotRequirement,
            settlement:cluster ? cluster.settlementName : '?',
            gold:Math.round(FB.landYield(s) * 10) / 10
          })) + '</div>';
      }
      if (FB.riseHerds.total(s)) {
        h += '<div class="progressnote">' + esc(FB.T('🐑 Animals in your herds: {count} · +{money:gold}/season', {
          count:FB.riseHerds.total(s), gold:Math.round(FB.riseHerds.income(s) * 10) / 10
        })) + '</div>';
      }
      if (FB.station.isLanded(s.player, s)) {
        const lg = s.player.liege && s.player.liege !== 'player' && s.realms[s.player.liege];
        h += '<div class="progressnote">' + esc(FB.T('💰 Seasonal revenue ~{money:gold} · 🛡 levy ~{men} men', {
          gold: FB.playerTax(s), men: FB.playerLevy(s)
        })) + (lg ? ' · ' + esc(FB.T('{term:vassal} of')) +
          ' <span class="linklike" data-liege="' + esc(s.player.liege) +
          '" title="' + esc(FB.T('See your {term:liege}’s sheet')) + '">' + esc(lg.name) + '</span>' :
          ' · ' + esc(FB.T('independent'))) + '</div>';
        if (s.player.provs && s.player.provs.length) {
          const dcap = FB.domainCap(s), dheld = s.player.provs.length, dover = dheld > dcap;
          h += '<div class="progressnote' + (dover ? ' warnote' : '') + '">' +
            esc(FB.T('🏰 Domain {held}/{cap} held directly', { held: dheld, cap: dcap })) +
            (dover ? ' · ' + esc(FB.T('overextended — your income & levy cut {pct}%', {
              pct: Math.round((1 - FB.domainPenalty(s)) * 100)
            })) : '') + '</div>';
        }
        const settlementCap = FB.settlementCapacityProjection(s);
        h += '<div class="progressnote' + (settlementCap.over ? ' warnote' : '') + '">' +
          esc(FB.T('Settlements: {held}/{cap}', { held:settlementCap.directCount, cap:settlementCap.limit })) +
          (settlementCap.over ? ' &middot; ' + esc(FB.T('Settlement income and levy reduced by {percent}%', {
            percent:Math.round((1 - settlementCap.multiplier) * 100)
          })) : '') + '</div>';
        /* One row per direct holding with buildings or ruins; the others are
           only counted in one line. A landmark is one of a kind, so it is
           named on its own row and is never a column, a count or a missing
           cell elsewhere. */
        const bldByProv = {};
        const bldLandmarks = {};
        const bldTypes = {};
        const bldSites = [];
        let bldEmpty = 0;
        for (const site of FB.directSettlements(s)) {
          const bp = site.provinceId, cells = {}, landmarks = [];
          for (const e of FB.builtIn(s, bp)) {
            if (e.s !== site.settlement || !FBDATA.buildings[e.id]) continue;
            if (FB.isFortificationBuilding(e.id) && !FB.canManageCountyBuildings(s, bp)) continue;
            if (FBDATA.buildings[e.id].landmark) { landmarks.push(e); continue; }
            if (!cells[e.id]) cells[e.id] = { count:0, ruins:0 };
            if (e.ruined) cells[e.id].ruins++;
            else cells[e.id].count++;
            bldTypes[e.id] = true;
          }
          if (!landmarks.length && !Object.keys(cells).length) { bldEmpty++; continue; }
          bldSites.push(site);
          bldByProv[bp + ':' + site.settlement] = cells;
          bldLandmarks[bp + ':' + site.settlement] = landmarks;
        }
        const bldCols = [];
        for (const id in FBDATA.buildings) if (bldTypes[id]) bldCols.push(id);
        if (bldSites.length || bldEmpty) {
          let grid = '';
          if (bldCols.length) {
            grid += '<div class="bldheaders" aria-hidden="true"><span class="bldname">' +
              esc(FB.T('Settlement')) + '</span>';
            for (const id of bldCols) {
              const d = FBDATA.buildings[id];
              grid += '<span class="bldcell bldcolhead">' +
                esc(dt(s, 'building', id, d, 'name')) + '</span>';
            }
            grid += '</div>';
          }
          for (const site of bldSites) {
            const bp = site.provinceId;
            const settlement = FB.settlementsOf(s, bp)[site.settlement];
            const cells = bldByProv[bp + ':' + site.settlement];
            const landmarks = bldLandmarks[bp + ':' + site.settlement];
            grid += '<button type="button" class="bldprov" id="bldsite-' +
              esc(bp) + '-' + site.settlement + '" data-bldprov="' +
              esc(bp) + '" data-bldsett="' + site.settlement + '" title="' +
              esc(FB.T('See the buildings of {settlement}', {
                settlement: settlement.name
              })) + '"><span class="bldname">' + esc(settlement.name) +
              '</span><span class="bldassets">';
            for (const id of bldCols) {
              const d = FBDATA.buildings[id];
              const name = dt(s, 'building', id, d, 'name');
              const counts = cells[id];
              if (counts) {
                grid += '<span class="bldcell"><span aria-hidden="true">' +
                  esc(d.icon) + '</span> ';
                if (counts.count) grid += '<span class="bldstanding">' +
                  esc(FB.T('{building} ×{count}', { building:name, count:counts.count })) + '</span>';
                if (counts.count && counts.ruins) grid += '<br>';
                if (counts.ruins) grid += '<span class="bldruined">' +
                  esc(FB.T('{building} ×{count} (ruined)', { building:name, count:counts.ruins })) + '</span>';
                grid += '</span>';
              } else {
                const none = FB.T('No {building}', { building: name });
                grid += '<span class="bldcell bldmiss">' + esc(none) + '</span>';
              }
            }
            grid += '</span>';
            for (const e of landmarks) {
              const d = FBDATA.buildings[e.id];
              const name = dt(s, 'building', e.id, d, 'name');
              grid += '<span class="bldlandmark' + (e.ruined ? ' bldruined' : '') +
                '"><span aria-hidden="true">' + esc(d.icon) + '</span> ' +
                esc(e.ruined ? FB.T('Ruins of {building}', { building:name }) : name) + '</span>';
            }
            grid += '</button>';
          }
          let rest = '';
          if (bldEmpty) {
            if (!bldSites.length) rest = bldEmpty === 1
              ? FB.T('Your settlement has no buildings.') : FB.T('Your settlements have no buildings.');
            else rest = bldEmpty === 1
              ? FB.T('1 other settlement has no buildings.')
              : FB.T('{count} other settlements have no buildings.', { count:bldEmpty });
          }
          h += '<div class="progressnote bldsummary"><span class="bldhead">🏗 ' +
            esc(FB.T('Buildings')) + '</span>' + (grid ? '<div class="bldgrid">' + grid + '</div>' : '') +
            (rest ? '<p class="bldempty">' + esc(rest) + '</p>' : '') + '</div>';
        }
      }
      break;
    }
    case 'next_steps': {
      if (!FB.game.uiPrefs || !FB.game.uiPrefs.hideBeginnerHints) {
        h += nextStepHint(s);
      }
      break;
    }
    }
    return h;
  }


  function renderActions(reuse) {
    const s = FB.state, box = $('tab-actions');
    /* A player returning to Deeds without an intervening refresh can keep the
       mounted controls, listeners, and disclosure state.
       Programmatic callers and dirty state always take the exact rebuild. */
    const groupingStyle = deedGroupingStyle();
    if (reuse && !actionsDirty && actionsRenderedState === s &&
        actionsRenderedLocale === FB.locale &&
        actionsRenderedGrouping === groupingStyle &&
        actionsSectionsSignature === deedSectionsSignature() && box.hasChildNodes()) {
      return;
    }
    /* Give desktop players a complete, stable keyboard map as soon as a life
       opens. Touch layouts keep no active keyboard section, and rerenders of
       the same life preserve whichever section the player selected. */
    if (activeActionState !== s) {
      activeActionState = s;
      activeActionSection = FB.isTouch ? null : focusSectionId();
      const focusSection = sectionsForFocus();
      focusSectionOpen = !!(focusSection && focusSection.open);
    } else if (activeActionSection &&
        actionSectionIndex(activeActionSection) < 0) {
      activeActionSection = FB.isTouch ? null : focusSectionId();
    }
    const sections = deedPanelSections();
    const scroller = $('sidebody');
    const retaining = actionsRenderedState === s;
    const retainedScroll = retaining ? scroller.scrollTop : 0;
    const retainedBuildingButtons = {};
    if (retaining) box.querySelectorAll('[data-bldprov]').forEach(function (button) {
      retainedBuildingButtons[button.id] = button;
    });
    const oldFocus = document.activeElement;
    let retainedFocus = null;
    if (retaining && oldFocus && box.contains(oldFocus)) {
      for (const attr of ['id', 'data-action-id', 'data-focus-id', 'data-story-card', 'data-story-affairs', 'data-travel-market', 'data-climb-entry', 'data-action-section', 'aria-controls']) {
        if (oldFocus.hasAttribute(attr)) {
          retainedFocus = [attr, oldFocus.getAttribute(attr)];
          break;
        }
      }
    }
    const retainedDetails = [];
    box.querySelectorAll('[aria-controls][aria-expanded="true"]').forEach(function (button) {
      // the commitments ledger keeps its own saved collapse preference
      if (retaining && button.id !== 'ongoing-commitments-toggle') {
        retainedDetails.push(button.getAttribute('aria-controls'));
      }
    });
    box.textContent = '';
    function focusChoices() {
      return FB.listFocusChoices ? FB.listFocusChoices(s) : FB.listFocuses(s).map(function (focus) {
        return { action:focus, can:true, reason:'', preview:null };
      });
    }
    const focuses = FB.loadTiming ? FB.loadTiming.measure('List focus choices',focusChoices) : focusChoices();
    /* Closed accordion groups need their visible count, not every cooldown,
       technology, and eligibility explanation. Defer that deeper work until
       a group's controls are actually constructed. */
    const instants = FB.loadTiming ? FB.loadTiming.measure('List visible deeds',FB.listInstants,FB,[s,{deferEligibility:true}]) :
      FB.listInstants(s, { deferEligibility:true });
    const storyPlan = deedStoryPlan(s, sections);
    if (storyDecisionsState !== s) {
      storyDecisionsState = s;
      storyDecisionsSeen = {};
    }
    /* The destination market sits where going into town sits at home. */
    const awayMarket = FB.travelMarket(s);
    const townDeed = awayMarket && FB.deeds.action('go_to_town');
    const awayMarketSection = townDeed
      ? FB.deeds.sectionForAction(townDeed, groupingStyle) : null;
    /* The climb sits with the deeds that raise the household's rank. */
    const rankDeed = FB.risePaths.climbShown(s) && FB.rankElevationDeed('standing');
    const climbSection = rankDeed ? FB.deeds.sectionForAction(rankDeed, groupingStyle) : null;
    const sectionItems = {};
    emptyDeedSections = {};
    for (const group of sections) {
      if (group.type !== 'deeds') continue;
      sectionItems[group.id] = FB.deeds.items(s, group, groupingStyle, instants);
      if (!sectionItems[group.id].length && !deedStoryCount(storyPlan, group.id) &&
          !group.statusLine && group.id !== awayMarketSection && group.id !== climbSection) {
        emptyDeedSections[group.id] = true;
      }
    }
    const visibleSignature = instants.map(function (item) {
      return item.a.id;
    }).join('|') + '#' + deedStorySignature(storyPlan);
    function deedFlow(action) {
      if (action && action.flow === 'choices') return 'choices';
      if (action && action.flow === 'no_day') return 'no-day';
      return 'now';
    }
    function deedFlowText(flow) {
      if (flow === 'choices') return FB.T('Opens choices…');
      if (flow === 'no-day') return FB.T('Resolves now · no day spent');
      return FB.T('Resolves now · spends one day');
    }
    /* A story's face shows its name and, when given, its one-line stage
       under it; the state and the story's own description also live in the
       shared details. */
    function storyEntryRow(id, label, state, detail, open, face) {
      const row = document.createElement('div');
      const btn = document.createElement('button');
      const detailsId = 'story-details-' + id;
      row.className = 'deed-entry settcard story-entry';
      row.setAttribute('data-deed-flow', 'choices');
      btn.type = 'button';
      btn.className = 'actionbtn deed-main-action';
      btn.setAttribute('data-deed-flow', 'choices');
      btn.setAttribute('aria-describedby', detailsId);
      btn.textContent = label;
      if (face) {
        const stage = document.createElement('span');
        stage.className = 'adesc story-stage';
        stage.textContent = face;
        btn.appendChild(stage);
      }
      btn.addEventListener('click', open);
      const actions = document.createElement('span');
      actions.className = 'settcard-actions';
      const detailsButton = document.createElement('button');
      detailsButton.type = 'button';
      detailsButton.className = 'btn small settcard-info deed-info';
      detailsButton.textContent = '?';
      detailsButton.title = FB.T('Details');
      detailsButton.setAttribute('aria-label', FB.T('Details'));
      detailsButton.setAttribute('aria-expanded', 'false');
      detailsButton.setAttribute('aria-controls', detailsId);
      actions.appendChild(detailsButton);
      const details = document.createElement('div');
      details.id = detailsId;
      details.className = 'settcard-details deed-details hidden';
      details.innerHTML = '<b>' + esc(deedFlowText('choices')) + '</b><br>' +
        '<span class="deed-status-text">' + esc(state || detail) + '</span>' +
        (state && detail ? '<p class="hint">' + esc(detail) + '</p>' : '');
      row.appendChild(btn);
      row.appendChild(actions);
      row.appendChild(details);
      return { row:row, button:btn };
    }
    /* A story entry opens the shared story sheet. Its face and details name
       the current stage, which for a checklist counts the goals done; the
       details add the story's intro. */
    function appendStoryEntries(body, groupId) {
      for (const entry of storyPlan.sections[groupId] || []) {
        const story = FB.stories.get(entry.id);
        const intro = story && story.intro ? story.intro(s, FB.stories.record(s, entry.id)) : '';
        const built = storyEntryRow(entry.id, entry.icon + ' ' + FB.T('{story}…', { story:entry.title }),
          entry.stage, intro, function () {
            UI.showStorySheet(entry.id);
          }, entry.stage);
        built.button.setAttribute('data-story-card', entry.id);
        body.appendChild(built.row);
      }
      if (storyPlan.affairsSection === groupId) {
        const placement = FBDATA.storyPlacements && FBDATA.storyPlacements.affairs;
        const built = storyEntryRow('affairs', (placement && placement.icon || '📜') + ' ' +
          FB.T('Affairs of the world…'), FB.T('{count} unfolding elsewhere', { count:storyPlan.affairs.length }),
          FB.T('Courts, campaigns and settlements elsewhere.'),
          function () { UI.showStoryAffairs(); });
        built.button.setAttribute('data-story-affairs', 'true');
        body.appendChild(built.row);
      }
    }
    function buildActionGroupBody(group, items) {
      const body = document.createElement('div');
      body.className = 'actiongroup-body';
      body.setAttribute('data-action-group-body', group.id);
      // The group's own subhead and status line head its story entries and deeds.
      const ih = document.createElement('div');
      ih.className = 'actionsubhead';
      ih.textContent = FB.deeds.text(s, group, 'subhead');
      if (ih.textContent) body.appendChild(ih);
      if (group.statusLine) {
        const status = document.createElement('div');
        status.className = 'progressnote';
        status.textContent = FB.deeds.text(s, group, 'statusLine');
        body.appendChild(status);
      }
      appendStoryEntries(body, group.id);
      if (group.id === climbSection) {
        const built = storyEntryRow('climb', '🧭 ' + FB.T('Your climb…'), '',
          FB.T('See your four ranks, every way to the next one and what your heir would keep.'),
          function () { UI.showClimb(); });
        built.row.className = 'deed-entry settcard';
        built.button.setAttribute('data-climb-entry', 'true');
        body.appendChild(built.row);
      }
      if (group.id === awayMarketSection) {
        const built = storyEntryRow('travel-market', '🏘 ' + FB.T('Visit the market…'), '',
          FB.T('Spend a day at a market in {county}. Buy its goods at local prices, or sell from the armory.', {
            county:FB.world.byId[awayMarket.pid].name
          }), function () { UI.showSettlements(); });
        built.row.className = 'deed-entry settcard';
        built.button.setAttribute('data-travel-market', awayMarket.pid);
        body.appendChild(built.row);
      }
      for (const listedItem of items) {
        let item = listedItem;
        if (listedItem.statusDeferred) {
          const status = FB.instantStatus(s, listedItem.a.id);
          item = {
            a:listedItem.a,
            can:status.can,
            reason:status.reason,
            preview:status.preview
          };
        }
        const row = document.createElement('div');
        const btn = document.createElement('button');
        const flow = deedFlow(item.a);
        const detailsId = 'deed-details-' + item.a.id;
        row.className = 'deed-entry settcard';
        row.setAttribute('data-deed-flow', flow);
        btn.className = 'actionbtn deed-main-action';
        btn.setAttribute('data-action-id', item.a.id);
        btn.setAttribute('data-deed-flow', flow);
        btn.setAttribute('aria-describedby', detailsId);
        btn.disabled = !item.can;
        const label = actionLabel(s, item.a.id, item.a);
        const detailText = FB.translateKnown(
          item.can ? item.a.desc(s) : item.reason);
        btn.innerHTML = shortcutHintFor('action:' + item.a.id) + esc(label);
        (function (id) {
          btn.addEventListener('click', function () {
            UI._gmModalAction = id;
            UI._gmModalTarget = 'action:' + id;
            FB.runInstant(FB.state, id);
          });
        })(item.a.id);
        const actions = document.createElement('span');
        actions.className = 'settcard-actions';
        const detailsButton = document.createElement('button');
        detailsButton.type = 'button';
        detailsButton.className = 'btn small settcard-info deed-info';
        detailsButton.textContent = '?';
        detailsButton.title = FB.T('Details');
        detailsButton.setAttribute('aria-label', FB.T('Details'));
        detailsButton.setAttribute('aria-expanded', 'false');
        detailsButton.setAttribute('aria-controls', detailsId);
        actions.appendChild(detailsButton);
        const details = document.createElement('div');
        details.id = detailsId;
        details.className = 'settcard-details deed-details hidden';
        details.innerHTML = '<b>' + esc(deedFlowText(flow)) + '</b><br>' +
          '<span class="deed-status-text">' + esc(detailText) + '</span>' + followersContextHtml(s, item.a);
        if (item.preview) {
          const previewSections = [
            { label:FB.T('Costs'), records:item.preview.costs || [] },
            { label:FB.T('Effects'), records:item.preview.effects || [] }
          ];
          for (const section of previewSections) {
            if (!section.records.length) continue;
            let previewHtml = '<div class="action-preview"><b>' +
              esc(section.label) + '</b><div class="event-impact-chips">';
            for (const record of section.records) {
              previewHtml += '<span class="event-impact-chip ' +
                receiptImpactClass(record) + '">' +
                esc(FB.eventImpactText(s, record, 'resolved')) + '</span>';
            }
            previewHtml += '</div></div>';
            details.innerHTML += previewHtml;
          }
          for (const note of item.preview.notes || []) details.innerHTML += '<p class="hint">' + esc(note) + '</p>';
        }
        row.appendChild(btn);
        row.appendChild(actions);
        row.appendChild(details);
        body.appendChild(row);
        if (FB.techUiRelevant(s) && !item.can && item.a.requiresTech &&
            !FB.techRequirementMet(s, item.a.requiresTech)) {
          const techId = firstMissingTech(s, item.a.requiresTech);
          const techButton = document.createElement('button');
          techButton.className = 'btn small contextual-help-link';
          techButton.setAttribute('data-action-tech', techId);
          techButton.textContent = FB.T('View prerequisite: {technology}', {
            technology:technologyName(s, techId)
          });
          techButton.addEventListener('click', function () {
            UI.showTechDetail(techId);
          });
          details.appendChild(techButton);
        }
      }
      if (SH.bindCardInfoToggles) SH.bindCardInfoToggles(body);
      return body;
    }
    function focusPreviewHtml(preview) {
      if (!preview) return '';
      let html = '';
      if (preview.seasonal && preview.seasonal.length) {
        html += '<div class="action-preview"><b>' +
          esc(FB.T('Seasonal effects')) +
          '</b><div class="event-impact-chips">';
        for (const record of preview.seasonal) {
          html += '<span class="event-impact-chip ' +
            receiptImpactClass(record) + '">' +
            esc(FB.eventImpactText(s, record, 'resolved')) + '</span>';
        }
        html += '</div></div>';
      }
      if (preview.daily && preview.daily.length) {
        html += '<div class="action-preview"><b>' +
          esc(FB.T('Daily effects')) +
          '</b><div class="event-impact-chips">';
        for (const record of preview.daily) {
          const change = FB.signedNumber(Math.round(record.amount * 1000) / 1000);
          html += '<span class="event-impact-chip ' +
            receiptImpactClass(record) + '">' + esc(FB.T(
              'Health {change} per day', { change:change })) + '</span>';
        }
        html += '</div></div>';
      }
      if (preview.training && preview.training.length) {
        html += '<div class="action-preview"><b>' +
          esc(FB.T('Seasonal training chances')) +
          '</b><div class="event-impact-chips">';
        for (const training of preview.training) {
          html += '<span class="event-impact-chip gain">' + esc(FB.T(
            '{skill}: {chance}% chance per season', {
              skill:FB.skillName(training.skill),
              chance:Math.round(training.seasonChance * 1000) / 10
            })) + '</span>';
        }
        html += '</div></div>';
      }
      for (const note of preview.notes || []) html += '<p class="hint">' + esc(note) + '</p>';
      return html;
    }
    function appendFocus(item, container) {
      const f = item.action;
      const cur = s.player.focus === f.id;
      const row = document.createElement('div');
      const btn = document.createElement('button');
      const detailsId = 'focus-details-' + f.id;
      row.className = 'deed-entry focus-entry settcard';
      btn.className = 'actionbtn deed-main-action' +
        (cur ? ' focused' : '');
      btn.setAttribute('data-focus-id', f.id);
      btn.setAttribute('aria-describedby', detailsId);
      btn.disabled = !item.can;
      btn.innerHTML = shortcutHintFor(focusShortcutTarget(f)) +
        (cur ? '◉ ' : '○ ') + esc(FB.focusLabel
          ? FB.focusLabel(s, f) : dt(s, 'focus', f.id, f, 'label'));
      (function (id) {
        btn.addEventListener('click', function () {
          FB.setFocus(FB.state, id);
        });
      })(f.id);
      const actions = document.createElement('span');
      actions.className = 'settcard-actions';
      const detailsButton = document.createElement('button');
      detailsButton.type = 'button';
      detailsButton.className = 'btn small settcard-info deed-info';
      detailsButton.textContent = '?';
      detailsButton.title = FB.T('Details');
      detailsButton.setAttribute('aria-label', FB.T('Details'));
      detailsButton.setAttribute('aria-expanded', 'false');
      detailsButton.setAttribute('aria-controls', detailsId);
      actions.appendChild(detailsButton);
      const details = document.createElement('div');
      details.id = detailsId;
      details.className = 'settcard-details deed-details hidden';
      details.innerHTML = esc(FB.translateKnown(
        item.can && FB.focusDescription ? FB.focusDescription(s, f) :
          (item.can ? f.desc(s) : item.reason))) + followersContextHtml(s, f) + focusPreviewHtml(item.preview);
      row.appendChild(btn);
      row.appendChild(actions);
      row.appendChild(details);
      container.appendChild(row);
      if (FB.techUiRelevant(s) && !item.can && f.requiresTech &&
          !FB.techRequirementMet(s, f.requiresTech)) {
        const techId = firstMissingTech(s, f.requiresTech);
        const techButton = document.createElement('button');
        techButton.className = 'btn small contextual-help-link';
        techButton.setAttribute('data-focus-tech', techId);
        techButton.textContent = FB.T('View prerequisite: {technology}', {
          technology:technologyName(s, techId)
        });
        techButton.addEventListener('click', function () {
          UI.showTechDetail(techId);
        });
        container.appendChild(techButton);
      }
    }
    function appendFocusSection(group) {
      if (!focuses.length) return;
      const fh = document.createElement('button');
      fh.className = 'actiongroup-toggle';
      fh.id = 'daily-focus-list';
      fh.setAttribute('data-action-section', group.id);
      fh.setAttribute('aria-expanded', focusSectionOpen ? 'true' : 'false');
      fh.innerHTML = '<span>' + actionSectionHintFor(group.id) +
        esc(FB.deeds.text(s, group, 'label')) +
        '</span><span>' + esc(String(focuses.length)) + ' ' +
        (focusSectionOpen ? '▾' : '▸') + '</span>';
      const focusBody = document.createElement('div');
      focusBody.className = 'actiongroup-body';
      focusBody.setAttribute('data-action-group-body', group.id);
      focusBody.hidden = !focusSectionOpen;
      fh.addEventListener('click', function () {
        setActiveActionSection(group.id);
        focusSectionOpen = !focusSectionOpen;
        fh.setAttribute('aria-expanded', focusSectionOpen ? 'true' : 'false');
        fh.lastElementChild.textContent = String(focuses.length) + ' ' +
          (focusSectionOpen ? '▾' : '▸');
        focusBody.hidden = !focusSectionOpen;
        refreshDeedPanelShortcuts();
      });
      box.appendChild(fh);
      for (const item of focuses) appendFocus(item, focusBody);
      box.appendChild(focusBody);
    }
    /* An on-screen lesson's deed stays reachable under either grouping. */
    const lessonDeed = UI.coachmarkDeedId ? UI.coachmarkDeedId() : null;
    for (const group of sections) {
      if (group.type === 'focus') {
        appendFocusSection(group);
        continue;
      }
      if (group.type !== 'deeds') {
        const html = FB.loadTiming ? FB.loadTiming.measure('Render Deeds section: ' + group.id,deedStaticSectionHtml,null,[s,group]) :
          deedStaticSectionHtml(s, group);
        box.insertAdjacentHTML('beforeend', html);
        continue;
      }
      const ga = sectionItems[group.id];
      if (emptyDeedSections[group.id]) continue;
      if (!Object.prototype.hasOwnProperty.call(actionGroupsOpen, group.id)) {
        actionGroupsOpen[group.id] = !!group.open;
      }
      if (lessonDeed && ga.some(function (item) {
        return item.a.id === lessonDeed;
      })) {
        actionGroupsOpen[group.id] = true;
      }
      const sectionStories = storyPlan.sections[group.id] || [];
      const storyWaiting = sectionStories.some(deedStoryWaiting);
      for (const entry of sectionStories) {
        if (!deedStoryWaiting(entry)) continue;
        const key = entry.id + '/' + entry.stage;
        if (storyDecisionsSeen[key]) continue;
        storyDecisionsSeen[key] = true;
        actionGroupsOpen[group.id] = true;
      }
      const total = ga.length + deedStoryCount(storyPlan, group.id) +
        (group.id === awayMarketSection ? 1 : 0) + (group.id === climbSection ? 1 : 0);
      const toggle = document.createElement('button');
      const open = !!actionGroupsOpen[group.id];
      toggle.className = 'actiongroup-toggle';
      toggle.setAttribute('data-action-group', group.id);
      toggle.setAttribute('data-action-section', group.id);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (storyWaiting) toggle.setAttribute('data-story-waiting', 'true');
      toggle.innerHTML = '<span>' + actionSectionHintFor(group.id) +
        esc(FB.deeds.text(s, group, 'label')) + (storyWaiting
          ? ' <span class="deed-story-marker" role="img" aria-label="' +
            esc(FB.T('A story decision is waiting')) + '" title="' +
            esc(FB.T('A story decision is waiting')) + '">●</span>' : '') +
        '</span><span>' + esc(String(total)) + ' ' +
        (open ? '▾' : '▸') + '</span>';
      let body = null;
      if (open) {
        body = buildActionGroupBody(group, ga);
      }
      (function (id, items, count) {
        toggle.addEventListener('click', function () {
          /* The panel summaries and eligibility checks are substantially more
             expensive than the disclosure itself. Keep this group's controls
             detached for reuse and leave the rest of Deeds mounted. */
          setActiveActionSection(id);
          const opening = !actionGroupsOpen[id];
          actionGroupsOpen[id] = opening;
          toggle.setAttribute('aria-expanded', opening ? 'true' : 'false');
          toggle.lastElementChild.textContent = String(count) + ' ' +
            (opening ? '▾' : '▸');
          if (opening) {
            if (!body) {
              body = buildActionGroupBody(group, items);
              FB.localizeTree(body);
            }
            box.insertBefore(body, toggle.nextSibling);
          } else if (body && body.parentNode === box) {
            box.removeChild(body);
          }
              refreshDeedPanelShortcuts();
        });
      })(group.id, ga, total);
      box.appendChild(toggle);
      if (body) box.appendChild(body);
    }
    box.querySelectorAll('[data-bldprov]').forEach(function (btn) {
      const retained = retainedBuildingButtons[btn.id];
      if (retained) {
        // Modal history can still hold this exact trigger while Deeds refreshes.
        retained.innerHTML = btn.innerHTML;
        retained.title = btn.title;
        btn.parentNode.replaceChild(retained, btn);
        return;
      }
      btn.addEventListener('click', function () {
        const pid = btn.dataset.bldprov;
        FB.map.centerOn(pid);
        UI.showSettlement(pid, Number(btn.dataset.bldsett));
      });
    });
    if ($('tutorial-dismiss')) {
      $('tutorial-dismiss').addEventListener('click', function () {
        delete s.player.flags.tutorial; // per-save opt-out; the card never returns
        renderActions();
      });
    }
    const tutorialTenure = $('tutorial-serf-tenure');
    if (tutorialTenure) {
      tutorialTenure.addEventListener('click', function () {
        UI.showRankDetails();
      });
    }
    refreshDeedPanelShortcuts();
    function focusActionControl(selector, fallbackGroup, scrollBlock) {
      const target = box.querySelector(selector) ||
        (fallbackGroup && box.querySelector(
          '[data-action-group="' + fallbackGroup + '"]'));
      if (!target) return;
      target.scrollIntoView({ block:scrollBlock || 'nearest' });
      target.focus({ preventScroll:true });
    }
    function revealActionControl(groupId, selector, scrollBlock) {
      if (groupId) {
        actionGroupsOpen[groupId] = true;
        activeActionSection = groupId;
      }
      renderActions();
      focusActionControl(selector, groupId, scrollBlock);
    }
    const commitmentsToggle = $('ongoing-commitments-toggle');
    if (commitmentsToggle) {
      commitmentsToggle.addEventListener('click', function () {
        FB.game.uiPrefs.commitmentsCollapsed =
          !FB.game.uiPrefs.commitmentsCollapsed;
        FB.game.saveUiPrefs();
        renderActions();
        const replacement = $('ongoing-commitments-toggle');
        if (replacement) replacement.focus({ preventScroll:true });
      });
    }
    document.querySelectorAll('#ongoing-commitments button[data-commitment]').forEach(
      function (button) {
        button.addEventListener('click', function () {
          const commitment = button.dataset.commitment;
          if (commitment === 'founding') {
            UI.showSettlementFounding();
          } else if (commitment === 'focus') {
            if (!focusSectionOpen) $('daily-focus-list').click();
            else setActiveActionSection(focusSectionId());
            focusActionControl('#daily-focus-list', null, 'start');
          } else if (commitment === 'personal-attention') {
            const target = FB.socialAttentionTarget(s);
            if (target) {
              UI.showCharModal(target.id);
            } else {
              setTab('network');
              const heading = $('network-connections');
              if (heading) {
                heading.scrollIntoView({ block:'start' });
                heading.focus({ preventScroll:true });
              }
            }
          } else if (commitment === 'political-attention') {
            UI.showForeignPolicy();
          } else if (commitment === 'research') {
            UI.showTech();
          } else if (commitment === 'travel') {
            const travelActions = FB.deeds.commitmentActions(commitment);
            const visibleTravel = travelActions.find(function (action) {
              return !!box.querySelector('[data-action-id="' + action.id + '"]') || action.show(s);
            });
            if (visibleTravel) revealActionControl(deedGroupForId(visibleTravel.id),
              travelActions.map(function (action) {
                return '[data-action-id="' + action.id + '"]';
              }).join(', '));
          } else if (commitment === 'finance') {
            UI.showFinance();
          } else if (commitment === 'intrigue') {
            UI.showIntrigueAssets();
          }
        });
      });
    if (UI.bindCampaigns) UI.bindCampaigns(box);
    box.querySelectorAll('[data-war-enemy]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const enemyRid = btn.getAttribute('data-war-enemy');
        if (enemyRid && UI.highlightEnemyRealm) {
          UI.highlightEnemyRealm(enemyRid);
        }
      });
    });
    FB.localizeTree(box);
    FB.paintFaces(box, s);
    observeBuildingSummaries(box);
    if (SH.bindCardInfoToggles) SH.bindCardInfoToggles(box);
    actionsRenderedState = s;
    actionsRenderedLocale = FB.locale;
    actionsRenderedGrouping = groupingStyle;
    actionsVisibleSignature = visibleSignature;
    actionsSectionsSignature = deedSectionsSignature();
    actionsAwayMarket = awayMarket ? awayMarket.pid : '';
    for (const id of retainedDetails) {
      const button = box.querySelector('[aria-controls="' + id + '"]');
      if (button && button.getAttribute('aria-expanded') === 'false') button.click();
    }
    scroller.scrollTop = retainedScroll;
    if (retainedFocus) {
      const target = box.querySelector('[' + retainedFocus[0] + '="' + retainedFocus[1] + '"]');
      if (target) target.focus({ preventScroll:true });
    }
    actionsLifeStage = actionLifeStage(s);
    deedStatusRefreshedState = s;
    deedStatusRefreshedTurn = s.turn;
    actionsDirty = false;
    if (lessonDeed && UI.refreshCoachmarkTarget) UI.refreshCoachmarkTarget();
    return instants;
  }

  /* Flowing time changes cooldown and resource eligibility much more often
     than it changes the shape of the Deeds catalogue. Refresh only mounted
     deed rows on a bounded cadence, preserving the panel tree and listeners.
     A visibility change is rare and requires an exact rebuild so actions are
     neither stranded nor exposed after their authored show gate changes. */
  function patchVisibleDeedStatus(s, btn, id) {
    /* The mounted row already established visibility. Status patches need
       eligibility, not presentation previews. */
    const status = FB.instantStatus(s, id, {
      shown:true, deferPreview:true
    });
    if (!status.action) return false;
    btn.disabled = !status.can;
    const details = $('deed-details-' + id);
    const statusText = details && details.querySelector('.deed-status-text');
    if (statusText) {
      statusText.textContent = FB.translateKnown(status.can
        ? status.action.desc(s) : status.reason);
    }
    return true;
  }

  function refreshVisibleDeedStatuses(options) {
    const s = FB.state;
    const box = $('tab-actions');
    if (!s || SH.activeTab !== 'actions' || !box || !box.hasChildNodes()) return;
    if (actionsSectionsSignature !== deedSectionsSignature()) {
      renderActions();
      return;
    }
    const force = !!(options && options.force);
    /* Coming of age changes the focus catalogue and every requiresAdult deed
       at once. It is a lifecycle boundary, not an ordinary cooldown update:
       rebuild immediately even when the bounded live-status interval has not
       elapsed, so child-era disabled controls cannot survive past age 16. */
    if (actionLifeStage(s) !== actionsLifeStage) {
      renderActions();
      return;
    }
    /* A destination market opens or closes with the stay, not on a cadence. */
    const market = FB.travelMarket(s);
    if ((market ? market.pid : '') !== actionsAwayMarket) {
      renderActions();
      return;
    }
    /* Most deed statuses stay on the bounded cadence. Mounted, disabled
       deeds with a known readiness deadline are the cheap exception: patch
       only the rows whose cooldown ended between general status passes. */
    const cadenceDue = force || deedStatusRefreshedState !== s ||
      s.turn - deedStatusRefreshedTurn >= LIVE_DEED_STATUS_DAYS;
    if (!cadenceDue) {
      const disabled = box.querySelectorAll('[data-action-id]:disabled');
      for (let i = 0; i < disabled.length; i++) {
        const btn = disabled[i];
        const id = btn.getAttribute('data-action-id');
        const readyTurn = FB.instantStatusReadyTurn
          ? FB.instantStatusReadyTurn(s, id) : null;
        if (!(readyTurn > deedStatusRefreshedTurn &&
            readyTurn <= s.turn) || btn._deedReadyTurn === readyTurn) {
          continue;
        }
        btn._deedReadyTurn = readyTurn;
        if (!patchVisibleDeedStatus(s, btn, id)) {
          renderActions();
          return;
        }
      }
      return;
    }
    deedStatusRefreshedState = s;
    deedStatusRefreshedTurn = s.turn;

    const visible = FB.listInstants(s, { deferEligibility:true });
    const visibleIds = {};
    // A story stage, a newly offered decision or a story moving to Affairs of
    // the world changes the mounted entries, so it takes the exact rebuild.
    const signature = visible.map(function (item) {
      visibleIds[item.a.id] = true;
      return item.a.id;
    }).join('|') + '#' + deedStorySignature(deedStoryPlan(s, deedPanelSections()));
    if (signature !== actionsVisibleSignature) {
      renderActions();
      return;
    }

    const buttons = box.querySelectorAll('[data-action-id]');
    for (let i = 0; i < buttons.length; i++) {
      const btn = buttons[i];
      const id = btn.getAttribute('data-action-id');
      if (!visibleIds[id]) {
        renderActions();
        return;
      }
      if (!patchVisibleDeedStatus(s, btn, id)) {
        renderActions();
        return;
      }
    }
  }

  /* the tutorial checklist: staged tracks that teach the game to a new life.
     Track and step state live in FB.tutorialStatus (main.js); completion
     toasts fire from FB.tutorialCheck on the coalesced refresh, so this
     render stays pure. */
  function tutorialCardHtml(s) {
    const status = FB.tutorialStatus(s);
    if (!status) return ''; // every track finished; the card retires this frame
    let h = '<div class="progressnote tutorial-card" id="tutorial-guidance"' +
      ' data-tutorial-track="' + esc(status.track.id) + '"><div class="tutorial-head">' +
      '<b>' + esc(status.track.icon) + ' ' + esc(status.track.title) + '</b>' +
      '<button type="button" class="btn small" id="tutorial-dismiss">' +
      esc(FB.T('Dismiss')) + '</button></div>';
    if (status.track.note) {
      h += status.track.link === 'serf-tenure'
        ? '<button type="button" class="linklike tutorial-context" ' +
          'id="tutorial-serf-tenure">' + esc(status.track.note) + '</button>'
        : '<p class="cmeta tutorial-context">' +
          esc(status.track.note) + '</p>';
    }
    h += '<ul>';
    for (const step of status.steps) {
      h += '<li' + (step.done ? ' class="done"' : '') + '>' +
        (step.done ? '✓ ' : '○ ') + esc(step.label) + '</li>';
    }
    return h + '</ul></div>';
  }

  /* The name of one kind of enterprise, also for rank requirement texts
     (js/progression.js). */
  FB.enterpriseTypeName = function (s, type) {
    return dt(s, 'enterprise', type, FBDATA.enterprises[type], 'name');
  };
  function ordinaryRouteText(s, kind) {
    if (kind === 'manor') return FB.T('Hold plots of land together and have them recognized in Deeds.');
    if (kind === 'barony') return FB.T('Ask your lord for a settlement or found one in Deeds.');
    return FB.T('Buy your freedom for {money:gold}, or petition your lord at +20 Standing.', {
      gold:FB.freedomPurchasePrice(s)
    });
  }
  /* The hint for a rise path that asks for more than the ordinary rules: the
     next rank, each route to it, its cost and the first thing missing. A path
     that keeps only the ordinary rules keeps their hint. */
  function riseStepHint(s) {
    const q = FB.risePaths.offersRecognition(s) && FB.standingElevationStatus(s);
    if (!q || !q.routes) return '';
    let freedom = FB.station.isSerf(s.player, s);
    let h = '<div class="progressnote path-hint" data-rise-hint>🧭 ' + esc(FB.T('Next rank: {title}', {
      title:FB.renderTitleSnapshot(q.titleData)
    })) + '<ul>';
    q.routes.forEach(function (row) {
      let text = '';
      if (row.kind === 'freedom') freedom = false;
      if (row.kind !== 'standing') {
        text = row.open ? ordinaryRouteText(s, row.kind) : FB.T('Still needed: {requirement}', { requirement:row.missing });
      } else {
        text = FB.rankElevationCostText(row.cost) + ' ' + (row.missing
          ? FB.T('Still needed: {requirement}', { requirement:row.missing })
          : !q.eligible ? q.reason : row.paid ? FB.T('Ready: seek recognition in Deeds.')
            : FB.T('You cannot yet pay the displayed recognition cost.'));
      }
      h += '<li data-rise-route="' + esc(row.id) + '">' + esc(text) + '</li>';
    });
    // The ordinary ways to freedom stay open beside any path.
    if (freedom) h += '<li>' + esc(ordinaryRouteText(s)) + '</li>';
    return h + '</ul></div>';
  }
  /* A lord without land: what they hold, and the way to a county or why
     there is none. */
  function landlessHint(s) {
    const reward = FB.risePaths.landless(s);
    if (!reward) return '';
    const rule = FB.station.promotion(s.player, s);
    const next = !rule ? FB.T('This government gives no county to a lord without land. A change of ruler may open the way.') :
      rule.route === 'county' ? FB.T('Path: a higher ruler may grant you a county. You need {standing} Standing with them and {prestige} prestige.',
        { standing:FBDATA.balance.countyOpinion, prestige:FBDATA.balance.countyPrestige }) +
        ' ' + FB.rankElevationCostText(FB.rankElevationCost(s, 3, 4)) : '';
    const held = { followers:FB.T('You lead followers but hold no land.'), office:FB.T('You hold a personal post but no land.'),
      notable:FB.T('You are a leading local figure but hold no land.') }[reward];
    return '<div class="progressnote path-hint" data-rise-lordship="' + esc(reward) + '">🧭 ' +
      esc(held + (next ? ' ' + next : '')) + '</div>' + (next ? '' : nextStepText(s));
  }

  /* A landless head of a following, or a person with a rank of their own
     held without land, has no household climb to show; Station & home names
     their way up instead. */
  function nextStepHint(s) {
    if (FB.mobile && FB.mobile.leaderRole(s) || FB.station.personalRank(s)) return '';
    return riseStepHint(s) || landlessHint(s) || nextStepText(s);
  }
  function nextStepText(s) {
    if (FB.standingProgression(s)) {
      const q = FB.standingElevationStatus(s);
      if (!q) return '<div class="progressnote path-hint">' + esc(FB.station.isImperial(s.player, s)
        ? FB.T('You stand at the summit of the world.')
        : FB.T('Your government offers your household no higher rank. A change of ruler or government may open the way.')) + '</div>';
      const bar = FB.standingElevationBar(s);
      if (bar) return '<div class="progressnote path-hint">' + esc(bar) + '</div>';
      return '<div class="progressnote path-hint">' + esc(FB.T(
        'Path: review station recognition in Deeds. Civic means, completed service and effective appointments offer alternative routes; a county needs a living grantor.')) +
        ' ' + esc(FB.rankElevationCostText(q.cost)) + '</div>';
    }
    const freedomMenu = FB.riseFreedom.menu(s);
    if (freedomMenu) {
      const next = freedomMenu.find(function (row) { return row.ready; }) ||
        freedomMenu.find(function (row) { return row.agreed; }) || freedomMenu[0];
      return '<div class="progressnote path-hint">🧭 ' + esc(FB.T('Path: your household can become free in these ways: {routes}.', {
        routes:freedomMenu.map(function (row) { return row.name; }).join(FB.T('; '))
      })) + ' ' + esc(next.ready ? FB.T('Ready now: {route}.', { route:next.name })
        : FB.T('{route}: {reason}', { route:next.name, reason:next.reason })) + '</div>';
    }
    if (FB.station.isSerf(s.player, s)) {
      return '<div class="progressnote path-hint">🧭 ' + esc(FB.T(
        'Path: save {money:gold} to buy freedom outright, or reach +20 Standing with your lord and petition for exact terms.',
        { gold: FB.freedomPurchasePrice(s) })) + '</div>';
    }
    const names = FB.risePaths.names(s);
    if (FB.station.isFreeholder(s.player, s)) {
      const cluster = FB.largestLandCluster(s);
      return '<div class="progressnote path-hint">🧭 ' + esc(names ? FB.T(
        'Next rank: {rank}. An heir of a later generation must hold your rank. Gather {needed} plots in one settlement ({cluster}/{needed}) and reach {prestige} prestige. Soldiering and religious service offer other roads.',
        {
          rank:names[2], cluster:cluster ? cluster.count : 0,
          needed:FBDATA.balance.manorPlotRequirement,
          prestige:FBDATA.balance.manorPrestige
        }) : FB.T(
        'Path: an heir of a later generation must inherit Freeholder standing. Assemble {needed} plots in one settlement ({cluster}/{needed}), then reach {prestige} prestige and fund recognition of the {term:manor}. Soldiering and the church offer other roads.',
        {
          cluster:cluster ? cluster.count : 0,
          needed:FBDATA.balance.manorPlotRequirement,
          prestige:FBDATA.balance.manorPrestige
        })) + ' ' + esc(FB.rankElevationCostText(
          FB.rankElevationCost(s, 1, 2))) + '</div>';
    }
    if (FB.station.isGentry(s.player, s)) {
      const command = FB.militaryCommandStatus && FB.militaryCommandStatus(s);
      if (names) return '<div class="progressnote path-hint">🧭 ' + esc(FB.gentryEstablished(s)
        ? FB.T('Next rank: {rank}. Ask your lord for a settlement ({prestige} prestige, {standing} Standing), or found one.', {
          rank:names[3], prestige:FBDATA.balance.baronyPrestige, standing:FBDATA.balance.baronyOpinion })
        : FB.T('Next rank: {rank}. An heir of a later generation may ask your lord for a settlement or found one. In this life, a battle won while commanding your ruler’s host can raise you (Martial {martial}, {prestige} prestige).', {
          rank:names[3], martial:command ? command.martialNeeded : 12, prestige:command ? command.prestigeNeeded : 120
        })) + (FB.gentryEstablished(s) ? ' ' + esc(FB.rankElevationCostText(FB.rankElevationCost(s, 2, 3))) : '') + '</div>';
      const foundingPath = FB.T('An established gentle house may also fund a new settlement charter to become {Term:baron}. Both ordinary routes require an heir of a later generation to inherit Gentry standing.');
      const text = FB.gentryEstablished(s)
        ? FB.T('Path: serve your lord, win renown ({prestige}+ prestige, Standing {standing}+), and petition for investiture as {term:baron}.',
          {
            prestige:FBDATA.balance.baronyPrestige,
            standing:FBDATA.balance.baronyOpinion
          })
        : FB.T('Path: establish your gentle house. An heir may petition for a barony. In this first life, a battle-proven favorite with Martial {martial}+ and {prestige}+ prestige may instead command a count-or-greater ruler’s field host; one real victory earns a barony. Church office remains another exceptional road.', {
          martial:command ? command.martialNeeded : 12,
          prestige:command ? command.prestigeNeeded : 120
        });
      return '<div class="progressnote path-hint">🧭 ' + esc(text) +
        ' ' + esc(foundingPath) + (FB.gentryEstablished(s) ? ' ' + esc(FB.rankElevationCostText(
          FB.rankElevationCost(s, 2, 3))) : '') + '</div>';
    }
    const tips = {
      3: 'Path: petition a higher ruler for an available county, inherit one, or challenge a count. A claim does not guarantee superior support.',
      4: 'Path: hold the majority of a de jure {term:duchy} (petition, inherit, or conquer), then claim recognition as {term:duke}.',
      5: 'Path: hold the majority of a de jure {term:kingdom}, win independence, then claim its crown.',
      6: 'Path: hold the majority of two {term:kingdom.other} of one {term:empire}, then claim imperial recognition.',
      7: 'You stand at the summit of the world.'
    };
    if (FB.station.rulesRealm(s.player, s) && !FB.dejureOf(s.player.provinceId).duchy) {
      return '<div class="progressnote path-hint">' + esc(FB.T(
        'This land has no title hierarchy. Effective customary jurisdiction can support a territorial claim.')) + '</div>';
    }
    const nextCost = FB.station.isLanded(s.player, s) && !FB.station.isImperial(s.player, s)
      ? FB.rankElevationCostText(FB.rankElevationCost(
        s, s.player.tier, FB.station.next(s.player, s))) : '';
    return '<div class="progressnote path-hint">🧭 ' +
      esc(FB.T(tips[s.player.tier] || '')) +
      (nextCost ? ' ' + esc(nextCost) : '') + '</div>';
  }

  function skillBars(c) {
    let h = '';
    const soft = FBDATA.balance.skillSoftCap || 20;
    for (const k of FB.SKILLS) {
      const v = FB.skillOf(c, k);
      const name = FB.skillName(k);
      // the bar fills to the soft cap; past it the number keeps climbing and
      // the bar turns bright to mark mastery beyond the soft cap
      h += '<div class="skillrow" data-self-skill="' + esc(k) +
        '"><button type="button" class="skill-label linklike" ' +
        'data-guide-skill="' + esc(k) + '" title="' +
        esc(FB.T('What does {skill} affect?', { skill:name })) + '">' +
        esc(name) + '</button>' +
        '<span class="bar"><i' + (v > soft ? ' class="over"' : '') + ' style="width:' +
        Math.min(100, v / soft * 100) + '%"></i></span><span class="num">' + v + '</span></div>';
    }
    return h;
  }
  const TRAIT_CLASS_ORDER = ['disposition', 'formation', 'reputation', 'condition', 'other'];
  const TRAIT_CLASS_NAMES = {
    disposition:'Disposition', formation:'Formation', reputation:'Reputation',
    condition:'Condition', other:'Other'
  };
  function traitClassId(trait) {
    const id = trait && trait['class'];
    return TRAIT_CLASS_ORDER.indexOf(id) >= 0 ? id : 'other';
  }
  function traitClassName(trait) {
    return FB.T(TRAIT_CLASS_NAMES[traitClassId(trait)]);
  }
  function traitChip(s, id, trait) {
    const name = dt(s, 'trait', id, trait, 'name');
    return '<button type="button" class="traitchip" data-trait="' + esc(id) +
      '" aria-label="' + esc(FB.T('{trait}, {className}', {
        trait:name, className:traitClassName(trait)
      })) + '">' + esc(trait.icon || '') + (trait.icon ? ' ' : '') +
      esc(name) + '</button>';
  }
  function traitChips(s, c, grouped) {
    if (!c.traits || !c.traits.length) {
      return '<span class="cmeta">' + esc(FB.T('No notable traits.')) + '</span>';
    }
    if (!grouped) {
      let flat = '';
      for (const id of c.traits) {
        const trait = FBDATA.traits[id];
        if (trait && FB.systemContentEnabled(s, trait, { character:c })) flat += traitChip(s, id, trait);
      }
      return flat || '<span class="cmeta">' + esc(FB.T('No notable traits.')) + '</span>';
    }
    const groups = {
      disposition:[], formation:[], reputation:[], condition:[], other:[]
    };
    for (const id of c.traits) {
      const trait = FBDATA.traits[id];
      if (trait && FB.systemContentEnabled(s, trait, { character:c })) groups[traitClassId(trait)].push({ id:id, trait:trait });
    }
    let h = '<div class="traitgroups">';
    for (const classId of TRAIT_CLASS_ORDER) {
      const group = groups[classId];
      if (!group.length) continue;
      h += '<div class="traitgroup"><div class="traitgroup-label">' +
        esc(FB.T(TRAIT_CLASS_NAMES[classId])) + '</div><div class="traitgroup-chips">';
      for (const item of group) h += traitChip(s, item.id, item.trait);
      h += '</div></div>';
    }
    return h + '</div>';
  }

  function healthWord(hp) {
    return FB.T(hp >= 9 ? 'Hale' : hp >= 7 ? 'Worn' : hp >= 5 ? 'Wounded' :
      hp >= 3 ? 'Grievously wounded' : 'At death’s door');
  }

  function selfLiveValueRow(id, label, value) {
    return '<div class="kv" data-self-value="' + esc(id) + '"><span>' +
      esc(FB.T(label)) + '</span><b>' + value + '</b></div>';
  }

  function refreshLiveSelfValues() {
    const s = FB.state;
    const panel = $('tab-char');
    const me = s && s.player && s.chars[s.player.charId];
    if (!me || !panel || panel.offsetParent === null) return;
    const portrait = panel.querySelector('#selfportrait');
    if (portrait && FB.paintPortrait) {
      /* The retained Self tree skips its normal render on live ticks, but
         the protagonist's face is live state too: age, health, ailments,
         appearance, equipment, profession, and rank all affect it. The
         canvas stamp makes an unchanged call cheap and changed art paints
         synchronously. */
      FB.paintPortrait(portrait, me, s.date.year, { state:s });
    }
    const age = panel.querySelector('[data-self-value="age"] b');
    const health = panel.querySelector('[data-self-value="health"] b');
    if (age) age.textContent = FB.ageOf(me, s.date.year);
    if (health) health.textContent = Math.round(me.health) + ' / 10 ' +
      String.fromCharCode(183) + ' ' + healthWord(me.health);
    const serviceDays = panel.querySelector('[data-self-service-days]');
    if (serviceDays) serviceDays.textContent = FB.T('{days} working days in this role', {
      days:FB.householdServiceProgress(s).roleDays
    });
    const soft = FBDATA.balance.skillSoftCap || 20;
    for (const key of FB.SKILLS) {
      const row = panel.querySelector('[data-self-skill="' + key + '"]');
      if (!row) continue;
      const value = FB.skillOf(me, key);
      const number = row.querySelector('.num');
      const fill = row.querySelector('.bar i');
      if (number) number.textContent = value;
      if (fill) {
        fill.style.width = Math.min(100, value / soft * 100) + '%';
        fill.classList.toggle('over', value > soft);
      }
    }
  }

  /* the named wounds & sicknesses the player carries (see FBDATA.ailments) */
  function ailmentChips(s, me) {
    const ails = FB.ailmentsOf(me);
    if (!ails.length && !s.player.flags.ill) return '';
    let h = '';
    for (const a of ails) {
      h += '<span class="traitchip" data-ailment="' + a.id + '">' + a.def.icon + ' ' +
        esc(dt(s, 'ailment', a.id, a.def, 'name')) + '</span>';
    }
    // saves from before named ailments know only the bare flag
    if (s.player.flags.ill && !FB.hasAilmentKind(me, 'sickness')) {
      h += '<span class="traitchip" data-ailment="ill">🤒 ' + esc(FB.T('Ill')) + '</span>';
    }
    return '<div class="kv"><span>' + esc(FB.T('Ailments')) + '</span></div>' + h;
  }

  /* the 🎓 upbringing summary line, shared by the Self tab and character sheets */
  function upbringingNote(s, c) {
    const focusName = (c.edu && c.edu.focus) ? FB.skillName(c.edu.focus) : FB.T('none chosen');
    const schoolId = FB.schoolingId(s, c);
    let instruction = FB.T('home instruction');
    if (schoolId && FBDATA.schooling[schoolId]) {
      instruction = dt(s, 'schooling', schoolId, FBDATA.schooling[schoolId], 'name');
    } else if (c.edu && c.edu.tutorId === 'self') instruction = FB.T('you yourself');
    else if (c.edu && c.edu.tutorId && s.chars[c.edu.tutorId] && !s.chars[c.edu.tutorId].dead) {
      instruction = s.chars[c.edu.tutorId].name;
    }
    const chance = Math.round(Math.min(FBDATA.balance.educationChanceCap || 0.9,
      FB.educationInstructionChance(s, c) + FB.holdingBonus(s, 'edu') +
      (FB.householdStandardEffect ? FB.householdStandardEffect(s, 'education') : 0)) * 100);
    const fee = FB.schoolingCost(s, c);
    let note = FB.T('🎓 Upbringing — focus: {focus} · instruction: {instruction} · {chance}% yearly', {
      focus:focusName, instruction:instruction, chance:chance
    });
    if (fee) note = FB.T('{summary} · {money:amount} each season', {
      summary:note, amount:fee
    });
    if (c.edu && c.edu.schoolUnpaid) {
      note = FB.T('{summary} · fee unpaid; this term is paused', { summary:note });
    }
    let h = '<div class="progressnote">' + esc(note) +
      (FB.ageOf(c, s.date.year) < 6 ? ' <span class="cmeta">' +
      esc(FB.T('(lessons begin at age 6)')) + '</span>' : '') + '</div>';
    const terms = c.edu && c.edu.schoolTerms && typeof c.edu.schoolTerms === 'object' &&
      !Array.isArray(c.edu.schoolTerms) ? c.edu.schoolTerms : {};
    const warned = {};
    for (const id in terms) {
      const def = FBDATA.schooling[id];
      const count = Math.min(4, Math.max(0, Math.floor(Number(terms[id]) || 0)));
      const annualMortality = def ? Math.min(1,
        Math.max(0, Number(def.annualMortality) || 0)) : 0;
      if (!annualMortality || !count) continue;
      warned[id] = 1;
      const risk = Math.round(annualMortality * count / 4 * 1000) / 10;
      h += '<div class="progressnote">' + esc(FB.T(
        '⚠ {school}: {terms}/4 completed terms · {risk}% extra fatality risk at New Year', {
          school:dt(s, 'schooling', id, def, 'name'), terms:count, risk:risk
        })) + '</div>';
    }
    const activeDef = schoolId && FBDATA.schooling[schoolId];
    const activeMortality = activeDef ? Math.min(1,
      Math.max(0, Number(activeDef.annualMortality) || 0)) : 0;
    if (activeMortality && !warned[schoolId]) {
      const termRisk = Math.round(activeMortality / 4 * 1000) / 10;
      const annualRisk = Math.round(activeMortality * 1000) / 10;
      h += '<div class="progressnote">' + esc(FB.T(
        '⚠ Each completed term at {school} adds {termRisk}% extra fatality risk at New Year ({annualRisk}% after four terms).', {
          school:dt(s, 'schooling', schoolId, activeDef, 'name'),
          termRisk:termRisk, annualRisk:annualRisk
        })) + '</div>';
    }
    return h;
  }

  function livelihoodNote(s, c, interactive, hideWork) {
    const career = FB.careerOf(s, c);
    const def = career && FBDATA.careers[career.profession];
    if (!def) return '';
    if (hideWork) return religiousLivelihoodHtml(s, c);
    const former = c.id === s.player.charId && FB.station.isLanded(s.player, s);
    // A ruler who never worked a trade is given none; the sheet still lists the household's work.
    if (former && !FB.playerFormerCalling(s)) return (interactive
      ? '<button type="button" class="actionbtn" id="self-work">' + esc(FB.T('🧰 Work and enterprises…')) + '</button>'
      : '') + religiousLivelihoodHtml(s, c);
    let detail = FB.careerTitle(s, c);
    if (def.guild) detail += ' · ' + FB.guildTitle(career);
    const service = c.id === s.player.charId && FB.householdServiceRecord(s);
    const workLabel = esc(former
      ? FB.T('🧰 Former calling — {career}', { career:detail })
      : service && service.status !== 'ended'
      ? FB.T('🧰 Recorded occupation — {career}', { career:detail })
      : FB.T('🧰 Work — {career}', { career:detail }));
    return (interactive && FB.deeds.fits(s, 'livelihoods')
      ? '<button type="button" class="actionbtn" id="self-work">' + workLabel + '</button>'
      : '<div class="progressnote">' + workLabel + '</div>') + religiousLivelihoodHtml(s, c);
  }

  function religiousLivelihoodHtml(s, c) {
    let h = '';
    const standings = FB.religiousStandings ? FB.religiousStandings(s, c) : [];
    for (let i = 0; i < standings.length; i++) {
      const standing = standings[i];
      h += '<div class="progressnote">' + esc(FB.T(
        standing.kind === 'lay'
          ? '🕯 Lay standing — {rank}' : '🛐 Vocation — {rank}', {
          rank:FB.religiousRankTitle(s, c, standing.path)
        })) + '</div>';
    }
    const bishopric = FB.bishopricOf && FB.bishopricOf(s, c);
    if (bishopric) {
      const see = FB.world.byId[bishopric.seeProvinceId];
      h += '<div class="progressnote">' + esc(FB.T(
        '⛪ Episcopal office — Bishop of {see}', {
          see:see ? see.name : bishopric.seeProvinceId
        })) + '</div>';
    }
    return h;
  }

  function bindSelfWorkButton() {
    const work = $('self-work');
    if (!work || work._selfWorkBound) return;
    work._selfWorkBound = true;
    work.addEventListener('click', function () {
      if (UI.showLivelihoods) UI.showLivelihoods();
    });
  }

  function itemSlotLabel(slot) {
    if (slot === 'head') return FB.T('Head');
    if (slot === 'neck') return FB.T('Neck');
    if (slot === 'cloak') return FB.T('Cloak');
    if (slot === 'body') return FB.T('Body');
    if (slot === 'waist') return FB.T('Waist');
    if (slot === 'gloves') return FB.T('Gloves');
    if (slot === 'feet') return FB.T('Feet');
    if (slot === 'leftHand') return FB.T('Left hand');
    if (slot === 'rightHand') return FB.T('Right hand');
    if (slot === 'ring') return FB.T('Ring');
    return slot;
  }
  function itemWearerText(s, ref) {
    const at = FB.itemAssignment && FB.itemAssignment(s, ref);
    if (!at) return FB.T('In the armory');
    const c = s.chars[at.cid];
    return c ? FB.T('Worn by {name}', { name:FB.fullName(c) }) : FB.T('Equipped');
  }
  function equipmentBlockedText(reason) {
    if (reason === 'travel') {
      return FB.T('Equipment cannot be changed while the household is traveling.');
    }
    if (reason === 'event') {
      return FB.T('Resolve the current event before changing equipment.');
    }
    return '';
  }
  function equipmentBonusHtml(s, c) {
    const fx = {};
    const keys = FB.SKILLS.concat(['battle', 'prestige', 'piety', 'gold', 'health']);
    for (let i = 0; i < keys.length; i++) {
      const value = FB.itemBonus(s, keys[i], c.id);
      if (value) fx[keys[i]] = value;
    }
    const summary = SH.itemFxText({ fx:fx });
    return '<div class="equip-bonuses"><div class="equip-bonus-heading">' +
      esc(FB.T('Equipment bonuses')) + '</div><div' +
      (summary ? '' : ' class="cmeta"') + '>' +
      esc(summary || FB.T('No equipment bonuses.')) + '</div></div>';
  }

  function equipmentSlotDetailsHtml(s, slot, ref, item, blocked) {
    let h = '<b>' + esc(itemSlotLabel(slot)) + '</b>';
    if (item) {
      const quality = item.ordinary
        ? FB.itemQualityName(item.quality) : SH.rarityName(item.def.rarity);
      const fx = SH.itemFxText(item) || FB.T('No mechanical effect');
      h += '<p><b>' + item.def.icon + ' ' + esc(FB.itemName(s, ref)) +
        '</b> · ' + esc(quality) + '</p>' +
        '<p>' + esc(dt(s, 'item', item.defId, item.def, 'desc')) + '</p>' +
        '<p><i>' + esc(fx) + '</i></p>' +
        '<p class="cmeta">' + esc(FB.T('Worth about {money:gold}.', {
          gold:item.value
        })) + '</p>' +
        (item.grip === 2 ? '<p class="cmeta">' +
          esc(FB.T('Occupies both hands.')) + '</p>' : '') +
        (FB.isProtected && FB.isProtected(s, 'equipmentItem', ref)
          ? '<p class="cmeta">' + esc(FB.T(
            'Protected from automatic equipment changes.')) + '</p>' : '');
    } else {
      h += '<p>' + esc(FB.T('Empty slot.')) + '</p>';
    }
    h += '<p class="cmeta">' + esc(blocked
      ? equipmentBlockedText(blocked)
      : FB.T('Select this slot to choose an exact object from the family armory.')) +
      '</p>';
    return h;
  }

  function equipmentSheetHtml(s, c) {
    const loadout = FB.loadoutOf(s, c.id);
    const blocked = FB.equipmentBlockedReason ? FB.equipmentBlockedReason(s) : null;
    let h = '<div class="paper-sheet"><div class="paper-figure">' +
      '<canvas class="paperdoll" data-cid="' + c.id +
      '" width="' + Math.round(192 * FB.portraitDpr) + '" height="' +
      Math.round(360 * FB.portraitDpr) + '" role="img" aria-label="' +
      esc(FB.T('Full figure of {name}', { name:FB.fullName(c) })) + '"></canvas>' +
      equipmentBonusHtml(s, c) + '</div>' +
      '<div class="equip-panel"><div class="equip-heading">' + esc(FB.T('Equipment')) +
      '</div>';
    /* ===== Figures and garments: infant note =====
       A character younger than the infant age (FB.figureChildren) is
       swaddled or carried and cannot equip gear: the sheet says so on its
       face, with the reason behind the shared Details disclosure, and its
       slots, Equip Best and the barber stay disabled. */
    const infant = !!(FB.figureChildren && FB.figureChildren.infantOf(s, c));
    if (infant) {
      const infantId = 'equipment-infant-details-' + c.id;
      h += '<div class="equip-infant equip-slot-card settcard" data-equip-infant="' + c.id + '">' +
        '<div class="equip-slot-face">' +
        '<button type="button" class="equip-slot equip-infant-face" aria-disabled="true" ' +
        'data-action-tooltip="' + infantId + '" aria-describedby="' + infantId + '"><span>' +
        esc(FB.T('Gear')) + '</span><b>' +
        esc(FB.T('{name} is too young to equip gear.', { name:FB.fullName(c) })) +
        '</b></button><span class="settcard-actions equip-slot-actions">' +
        '<button type="button" class="btn small settcard-info equip-slot-info" ' +
        'aria-expanded="false" aria-controls="' + infantId + '" title="' +
        esc(FB.T('Details')) + '" aria-label="' + esc(FB.T('Details')) +
        '">?</button></span></div>' +
        '<div class="settcard-details equip-slot-details hidden" id="' + infantId + '">' +
        '<b>' + esc(FB.T('Gear')) + '</b><p>' + esc(FB.T(
          'A child under age {age} is swaddled or carried and cannot wear or hold gear. The slots open at age {age}.',
          { age:FB.figureChildren.infantAge })) + '</p></div></div>';
    }
    /* ===== end infant note ===== */
    /* ===== Figures and garments: equipment grid =====
       One card per equipment slot in FB.ITEM_SLOTS order: ten cards (head,
       neck, cloak, body, waist, gloves, feet, left hand, right hand, ring)
       in the shared two-column grid at every width, each with its Details
       tooltip on roomy layouts and its ? disclosure on compact ones. */
    h += '<div class="equip-grid">';
    for (const slot of FB.ITEM_SLOTS) {
      const ref = loadout[slot];
      const item = ref && FB.resolveItem(s, ref);
      let value = item ? item.def.icon + ' ' + FB.itemName(s, ref) : FB.T('Empty');
      if (item && item.grip === 2) value += ' - ' + FB.T('two-handed');
      const aria = FB.T('{slot}: {item}', {
        slot:itemSlotLabel(slot),
        item:item ? FB.itemName(s, ref) : FB.T('Empty')
      });
      const detailsId = 'equipment-slot-details-' + c.id + '-' + slot;
      h += '<div class="equip-slot-card settcard">' +
        '<div class="equip-slot-face">' +
        '<button type="button" class="equip-slot" data-equip-cid="' + c.id +
        '" data-equip-slot="' + slot + '" data-action-tooltip="' + detailsId +
        '" aria-describedby="' + detailsId + '" aria-label="' + esc(aria) + '"' +
        (blocked || infant ? ' disabled' : '') + '><span>' + esc(itemSlotLabel(slot)) +
        '</span><b>' + esc(value) + '</b></button>' +
        '<span class="settcard-actions equip-slot-actions">' +
        '<button type="button" class="btn small settcard-info equip-slot-info" ' +
        'aria-expanded="false" aria-controls="' + detailsId + '" title="' +
        esc(FB.T('Details')) + '" aria-label="' + esc(FB.T('Details')) +
        '">?</button></span></div>' +
        '<div class="settcard-details equip-slot-details hidden" id="' +
        detailsId + '">' +
        equipmentSlotDetailsHtml(s, slot, ref, item, blocked) + '</div></div>';
    }
    /* ===== end equipment grid ===== */
    h += '</div>' + (blocked ? '<div class="progressnote warnote">' +
      esc(equipmentBlockedText(blocked)) + '</div>' : infant ? '' :
      '<div class="equip-note">' + esc(FB.T(
        'Choose a slot, then choose an exact object from the family armory. Changes cost no day.')) +
      '</div>') +
      '<button type="button" class="btn equip-best-action" id="equipment-best"' +
      (blocked || infant ? ' disabled' : '') + '>' +
      esc(FB.T('Equip Best…')) + '</button>' +
      (c.id === s.player.charId
        ? '<button type="button" class="btn barber-action" id="equipment-barber"' +
          (blocked || infant ? ' disabled' : '') + '>' + esc(FB.T('Visit Barber…')) + '</button>'
        : '') +
      '<button type="button" class="btn goods-open" id="equipment-goods">' +
      esc(FB.T('Goods of the world…')) + '</button></div></div>';
    return h;
  }
  function wireEquipmentButtons(root, returnMode) {
    if (!root) return;
    const buttons = root.querySelectorAll('[data-equip-cid][data-equip-slot]');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        UI.showEquipSlot(buttons[i].getAttribute('data-equip-cid'),
          buttons[i].getAttribute('data-equip-slot'), returnMode);
      });
    }
  }

  function itemChips(s, ids) {
    ids = ids || FB.itemList(s);
    if (!ids.length) return '<span class="cmeta">' + esc(FB.T('Nothing of note.')) + '</span>';
    let h = '';
    for (const ref of ids) {
      const item = FB.resolveItem(s, ref);
      if (item) {
        const pledged = FB.financeCollateralPledged &&
          FB.financeCollateralPledged(s, 'item', ref);
        h += '<span class="traitchip" data-item="' + esc(ref) + '" title="' +
          esc(pledged ? FB.T('Pledged to a lender') : itemWearerText(s, ref)) + '">' +
          item.def.icon + ' ' + esc(FB.itemName(s, ref)) +
          (pledged ? ' - ' + esc(FB.T('pledged')) : '') + '</span>';
      }
    }
    return h + '<div class="cmeta" style="font-size:var(--ui-label-size);margin-top:2px">' +
      esc(FB.T('The armory is shared. Only equipped objects grant their powers.')) + '</div>';
  }

  /* the player's held titles (tier 3+): high dignities as rows, counties compact */
  function titleRows(s, t) {
    t = t || FB.playerTitles(s);
    if (!t.high.length && !t.counties.length) return '';
    let h = '';
    for (const e of t.high) {
      const titleName = esc(e.titleData ? FB.renderTitleSnapshot(e.titleData) : FB.L(e.t || ''));
      let targetPid = e.pid;
      if (!targetPid && e.did && FB.duchyCounties) {
        const dcs = FB.duchyCounties(e.did);
        if (dcs && dcs.length) targetPid = dcs[0];
      }
      const titleVal = targetPid
        ? '<button type="button" class="linklike" data-title-pid="' + esc(targetPid) + '">' + titleName + '</button>'
        : titleName;
      h += '<div class="kv self-title-row"><span>' + esc(FB.T(e.d)) + '</span><b>' +
        titleVal + '</b></div>';
    }
    if (t.counties.length) {
      const names = [];
      for (const pid of t.counties) {
        const pr = FB.world.byId[pid];
        const name = esc(pr ? pr.name : pid);
        names.push('<button type="button" class="linklike" data-title-pid="' + esc(pid) + '">' + name + '</button>');
      }
      h += '<div class="self-titles-counties"><span class="self-titles-counties-label">' +
        esc(FB.T('Counties ({count})', { count: t.counties.length })) +
        '</span><div class="self-titles-counties-list">' +
        names.join(' · ') +
        '</div></div>';
    }
    return h;
  }

  function selfSectionHtml(id, label, count, body) {
    const open = !!selfSectionsOpen[id];
    const bodyId = 'self-section-' + id;
    return '<button type="button" class="actiongroup-toggle self-section-toggle" ' +
      'data-self-section="' + id + '" aria-expanded="' + (open ? 'true' : 'false') +
      '" aria-controls="' + bodyId + '"><span>' + esc(FB.T(label)) + '</span><span>' +
      esc(String(count)) + ' ' + (open ? '▾' : '▸') + '</span></button>' +
      '<div id="' + bodyId + '" class="self-section-body' + (open ? '' : ' hidden') +
      '">' + body + '</div>';
  }

  function dynasticStatusRows(s, me) {
    let h = '';
    const claim = FB.fabricatedClaimOf(s);
    if (claim) {
      const pr = FB.world.byId[claim.pid];
      h += kv('Fabricated claim', esc(pr ? pr.name : claim.pid));
    }
    if (me.restorationRight) {
      const rr = me.restorationRight;
      h += kv('Crown-restoration right', esc(rr.titleName || FB.T('Disputed crown')));
    }
    const compact = FB.royalCompactOf(s);
    if (compact) {
      const realm = s.realms[compact.realmId];
      h += kv('Royal marriage compact', esc(realm ? realm.name : compact.realmId));
    }
    if (FB.allianceOf(s, 'player')) {
      h += kv('Defensive alliance', esc(allianceText(s, 'player')));
    }
    return h;
  }

  function religiousHeadStatusRow(s, religionId) {
    const rel = FB.religionOf(religionId, s);
    if (!rel) return '';
    if (!rel.head) {
      const parent = rel.parent && FB.religionOf(rel.parent, s);
      if (parent && parent.head) {
        const parentTitle = FB.faithDataText(
          s, s.player.charId, rel.parent, 'head.title', {});
        return kv('Religious head', esc(FB.T('None — separate from the {title}', {
          title:parentTitle
        })));
      }
      return kv('Religious head', esc(FB.T('None — no centralized office')));
    }
    if (FB.faithHasSystem(religionId, 'papacy', s) && FB.ensurePapacy) {
      const papacy = FB.ensurePapacy(s);
      const me = s.chars[s.player.charId];
      const obedienceId = FB.papalObedienceForCharacter(s, me) ||
        papacy.romanObedience;
      const obedience = papacy.obediences[obedienceId];
      const pope = obedience && obedience.claimantId &&
        s.chars[obedience.claimantId];
      const election = obedience && papacy.elections[obedience.id];
      const authorityBand = obedience &&
        FB.papalAuthorityBand(obedience.authority);
      const standing = obedience
        ? FB.T('{authority} authority · {band}', {
          authority:Math.round(obedience.authority),
          band:dt(s, 'papalAuthorityBand', authorityBand.id,
            authorityBand, 'name')
        })
        : '';
      const office = FB.T('Vacant · {standing}{ballot}', {
        standing:standing,
        ballot:election && election.phase !== 'resolved'
          ? FB.T(' · ballot {round}', { round:election.round || 0 }) : ''
      });
      return kv('Religious head', pope
        ? '<span class="religious-head-identity">' + FB.faceTag(pope, 32, 36) +
          '<span class="religious-head-copy"><button type="button" class="linklike" data-pope-character="' +
          esc(pope.id) + '">' + esc(FB.papalDisplayName(s, pope)) +
          '</button><span class="religious-head-standing">' + esc(standing) +
          '</span></span></span>' : esc(office));
    }
    const title = FB.religiousHeadTitle(s, religionId);
    const head = FB.religiousHeadOf(s, religionId);
    if (head) {
      return kv('Religious head', esc(FB.T('{title} · {realm}', {
        title:title, realm:head.name
      })));
    }
    const vacancy = FB.religiousHeadVacancy(s, religionId);
    const days = vacancy ? Math.max(0, s.turn - vacancy.turn) : 0;
    return kv('Religious head', esc(FB.T('{title} — vacant for {days} days', {
      title:title, days:days
    })));
  }

  function faithDetailsLink(s, religionId, id) {
    const rel = FB.religionOf(religionId, s);
    if (!rel) return esc(religionId);
    return '<button type="button" class="linklike"' +
      (id ? ' id="' + esc(id) + '"' : '') +
      ' data-faith-details="' + esc(religionId) + '" aria-label="' +
      esc(FB.T('Open details for {faith}', {
        faith:religionName(s, religionId)
      })) + '">' + esc(rel.icon) + ' ' + esc(religionName(s, religionId)) +
      '</button>';
  }

  function cultureDetailsLink(s, cultureId, id) {
    const culture = FB.cultureOf(cultureId, s);
    if (!culture) return esc(cultureId);
    return '<button type="button" class="linklike"' +
      (id ? ' id="' + esc(id) + '"' : '') +
      ' data-culture-details="' + esc(cultureId) + '" aria-label="' +
      esc(FB.T('Open details for {culture}', {
        culture:cultureName(s, cultureId)
      })) + '">' + esc(cultureName(s, cultureId)) + '</button>';
  }

  function rankDetailsLink(s) {
    const rank = FB.styledTitle(s);
    const landed = FB.station.isLanded(s.player, s);
    return '<button type="button" class="linklike" id="self-rank-details" ' +
      'aria-label="' + esc(FB.T(landed
        ? 'Open realm and demesne details for {rank}'
        : 'Open station and home details for {rank}', {
        rank:rank
      })) + '">' + esc(rank) + '</button>';
  }

  /* A rank held without land names the person; a following they head is
     the second line under it. */
  function personalRoleRow(s, personal, role) {
    if (!personal || !role) return '';
    return kv('Role', '<span data-leader-role-line="' + esc(role.kind) + '">' +
      esc(FB.mobile.roleText(role)) + '</span>');
  }

  /* A landless head of a following: the household's own rank and purse stay
     separate, and the way up is land, reached through the command sheet.
     A rank held without land is the person's own, for life, with no powers. */
  function leaderRoleHtml(s, role) {
    const personal = FB.station.personalRank(s);
    if (!role && !personal) return '';
    const commander = role && role.kind === 'commander';
    const open = role && FB.mobile.localRealms(s).indexOf(role.realmId) >= 0 && UI.showMobileConfederation;
    let h = '';
    if (personal) {
      h += personalRoleRow(s, personal, role) +
        '<div class="progressnote" data-personal-rank-note>' + esc(FB.T(
          '{rank} is your own rank for life. It brings no land, council, {term:vassal.other}, taxes or levies.', {
            rank:FB.householdTitle(s)
          })) + '</div>';
      if (role) {
        h += '<div class="progressnote" data-leader-household="' + esc(role.kind) + '">' +
          esc(FB.T(commander
            ? 'Your household purse is separate from the command you lead.'
            : 'Your household purse is separate from the people you lead.')) + '</div>';
      }
    } else {
      h += '<div class="progressnote" data-leader-household="' + esc(role.kind) + '">' +
        esc(FB.T(commander
          ? 'Your household’s own rank is {rank}. That rank and your household purse are separate from the command you lead.'
          : 'Your household’s own rank is {rank}. That rank and your household purse are separate from the people you lead.', {
          rank:FB.householdTitle(s)
        })) + '</div>';
    }
    return h + '<div class="progressnote" data-leader-rise>' + esc(FB.T(
        'You rise by winning land or being granted it, not through the household ranks.')) +
      (open ? ' <button type="button" class="panel-inline-link" id="rank-leader-command" data-leader-realm="' +
        esc(role.realmId) + '">' + esc(FB.T('Open {realm}', { realm:FB.L(role.name) })) + '</button>' : '') +
      '</div>';
  }

  function faithRelationText(status) {
    if (status === 'same') return FB.T('The same faith');
    if (status === 'in_fold') return FB.T('In communion');
    if (status === 'schismatic') return FB.T('Separate communion');
    if (status === 'hostile') return FB.T('Condemned as hostile');
    return FB.T('Unrelated faith');
  }

  function faithRelationListText(statuses) {
    return statuses.map(function (status) {
      if (status === 'same') return FB.T('Exact faith');
      if (status === 'in_fold') return FB.T('In-communion branches');
      if (status === 'schismatic') return FB.T('Separate branches');
      if (status === 'hostile') return FB.T('Hostile faiths');
      if (status === 'foreign') return FB.T('Unrelated faiths');
      return status;
    }).join(' · ');
  }

  function faithRuleSource(s, religionId, path) {
    const source = FB.faithValue(s, religionId, path).sourceId;
    return source ? religionName(s, source) : FB.T('Unknown');
  }

  function bindFaithDetails(root) {
    root.querySelectorAll('[data-pope-character]').forEach(function (button) {
      button.addEventListener('click', function () {
        UI.showCharModal(button.dataset.popeCharacter);
      });
    });
    const buttons = root.querySelectorAll('[data-faith-details]');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        UI.showFaithDetails(buttons[i].getAttribute('data-faith-details'));
      });
    }
  }

  function bindCultureDetails(root) {
    const buttons = root.querySelectorAll('[data-culture-details]');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        UI.showCultureDetails(buttons[i].getAttribute('data-culture-details'));
      });
    }
  }

  function cultureDynastyStyleText(culture) {
    if (culture.dyn === 'patronym') return FB.T('Patronymic (-sson / -datter)');
    if (culture.dyn === 'mac') return FB.T('Clan prefix (mac)');
    if (culture.dyn === 'ibn') return FB.T('Lineage prefix (Banu / Ibn)');
    if (culture.dyn === 'ov') return FB.T('Patronymic suffix (-ovich)');
    if (culture.dyn === 'ap') return FB.T('Patronymic prefix (ap)');
    if (culture.dyn === 'of_place') return FB.T('Toponymic (of [Place])');
    return FB.T('Family surname');
  }

  function identityConversionActionHtml(id, label, details) {
    const detailsId = id + '-details';
    return '<div class="identity-conversion-action settcard" ' +
      'aria-describedby="' + esc(detailsId) + '"><button type="button" ' +
      'class="actionbtn" id="' + esc(id) + '" aria-describedby="' +
      esc(detailsId) + '">' + esc(label) + '</button><span ' +
      'class="settcard-actions"><button type="button" ' +
      'class="btn small settcard-info" aria-expanded="false" aria-controls="' +
      esc(detailsId) + '" title="' + esc(FB.T('Details')) + '" aria-label="' +
      esc(FB.T('Details')) + '">?</button></span><div ' +
      'class="settcard-details identity-conversion-action-details hidden" ' +
      'id="' + esc(detailsId) + '"><p>' + esc(details) + '</p></div></div>';
  }

  function doctrineCostText(status) {
    const parts = [];
    if (status.pietyCost) {
      parts.push(FB.T('{amount} piety', { amount:status.pietyCost }));
    }
    if (status.prestigeCost) {
      parts.push(FB.T('{amount} prestige', { amount:status.prestigeCost }));
    }
    return parts.length ? parts.join(' + ') : FB.T('No resource cost');
  }

  function doctrineFalloutText(status) {
    return FB.T('Popular support: {amount}. Next reform in {days} days.', {
      amount:status.popularOpinion || 0, days:status.cooldownDays
    });
  }

  function doctrineSourceText(s, kind, status) {
    const names = (status.sources || []).map(function (id) {
      const identity = kind === 'faith' ? FB.religionOf(id, s) : FB.cultureOf(id, s);
      return FB.T(identity.name);
    });
    return names.length > 2
      ? FB.T('Known from: {identities}, and {count} others.', {
        identities:names.slice(0, 2).join(', '), count:names.length - 2
      })
      : FB.T('Known from: {identities}.', { identities:names.join(', ') });
  }

  function doctrineEffectHtml(s, kind, doctrineId, option, detailed) {
    let h = '<p><b>' + esc(FB.T('Effect')) + ':</b> ' + esc(FB.T(option.desc || '')) + '</p>';
    const definition = FBDATA.doctrineCatalogs[kind][doctrineId];
    if (definition.optionsFrom !== 'techTraditions') return h;
    const me = s.chars[s.player.charId];
    const current = FB.doctrineValue(s, kind, me.culture, doctrineId).value;
    const earlier = [], later = [];
    for (const id in FBDATA.tech) {
      const tech = FBDATA.tech[id];
      const history = tech.history || {};
      const adoption = history.adoption || {};
      const before = adoption[current] || adoption.default;
      const after = adoption[option.value] || adoption.default;
      if (!before || !after) continue;
      const floor = history.attested && Number(history.attested[0]) || 0;
      const oldYear = Math.max(floor, Number(before[0]), Number(before[1]));
      const newYear = Math.max(floor, Number(after[0]), Number(after[1]));
      if (!isFinite(oldYear) || !isFinite(newYear) || oldYear === newYear) continue;
      const rows = newYear < oldYear ? earlier : later;
      rows.push(FB.T('{technology}: {year} instead of {previous}', {
        technology:FB.T(tech.name), year:newYear, previous:oldYear
      }));
    }
    if (earlier.length) h += '<p><b>' + esc(FB.T('Earlier widespread adoption (examples)')) +
      ':</b><br>' + earlier.slice(0, detailed ? 2 : 1).map(esc).join('<br>') + '</p>';
    if (later.length) h += '<p><b>' + esc(FB.T('Later widespread adoption (examples)')) +
      ':</b><br>' + later.slice(0, detailed ? 2 : 1).map(esc).join('<br>') + '</p>';
    if (!earlier.length && !later.length) h += '<p>' + esc(FB.T('No change to widespread adoption dates compared with your current learning tradition.')) + '</p>';
    if (!detailed) return h + '<p class="muted">' + esc(FB.T('Requires local dominance at home or the capital. {Term:vassal.other} use sovereign traditions; faith may already provide earlier dates.')) + '</p>';
    return h + '<p>' + esc(FB.T('Earlier adoption can reduce research costs. Other traditions supplied by the realm’s faith may already provide earlier dates. Completed technology is retained; this grants no technology immediately. A new branch must become locally dominant at the {term:baron}’s home settlement or the ruler’s capital before its learning tradition applies. {Term:vassal.other} use their sovereign’s technology.')) + '</p>';
  }

  function doctrineRelationText(kind, relation) {
    if (kind === 'culture') {
      return relation === 'foreign'
        ? FB.T('Divergent from parent') : FB.T('Related to parent');
    }
    if (relation === 'hostile') return FB.T('Hostile to parent');
    if (relation === 'schismatic') return FB.T('Schismatic from parent');
    return FB.T('In the parent’s fold');
  }

  function doctrineDepartureText(count) {
    return Number(count) === 1
      ? FB.T('1 doctrine')
      : FB.T('{count} doctrines', { count:count });
  }

  function doctrineRowsHtml(s, kind, identityId) {
    const definitions = FB.doctrineDefinitions(kind);
    let h = '';
    for (let i = 0; i < definitions.length; i++) {
      const definition = definitions[i];
      if (definition.shownAboveDoctrine) continue;
      const current = FB.doctrineOption(
        s, kind, identityId, definition.id).definition;
      h += kv(definition.name, esc(FB.T(current.name)));
    }
    return h;
  }

  function doctrineBranchStatusHtml(s, kind, identityId) {
    const generated = kind === 'faith' ? s.faiths : s.cultures;
    if (!generated ||
        !Object.prototype.hasOwnProperty.call(generated, identityId)) return '';
    const identity = kind === 'faith'
      ? FB.religionOf(identityId, s) : FB.cultureOf(identityId, s);
    if (!identity || !identity.parent) return '';
    const divergence = FB.doctrineDivergence(
      s, kind, identityId, identity.parent);
    return kv('Departure from parent', esc(FB.T('{count} · {relation}', {
      count:doctrineDepartureText(divergence.count),
      relation:doctrineRelationText(kind, identity.relationToParent)
    })));
  }

  function doctrineHomeSpread(s, kind, identityId) {
    const generated = kind === 'faith' ? s.faiths : s.cultures;
    if (!generated || !Object.prototype.hasOwnProperty.call(
        generated, identityId) || !s.player || !FB.station.isLanded(s.player, s)) return null;
    const pid = s.player.provinceId;
    const settlement = s.player.homeSettlement !== undefined
      ? s.player.homeSettlement
      : (s.player.settlement !== undefined ? s.player.settlement : 0);
    if (!pid || !FB.playerControlsSettlementCommunity ||
        !FB.playerControlsSettlementCommunity(s, pid, settlement)) return null;
    const share = kind === 'faith'
      ? (FB.settlementReligionShare
        ? FB.settlementReligionShare(s, pid, settlement, identityId) : 0)
      : (FB.settlementCultureShare
        ? FB.settlementCultureShare(s, pid, settlement, identityId) : 0);
    return {
      pid:pid, settlement:settlement,
      share:FB.clamp(Number(share) || 0, 0, 1)
    };
  }

  function doctrineReturnParent(s, kind, identityId) {
    const table = kind === 'faith' ? s.faiths : s.cultures;
    const identity = kind === 'faith' ? FB.religionOf(identityId, s) : FB.cultureOf(identityId, s);
    return table && table[identityId] && identity.parent || null;
  }

  function doctrineReturnAction(s, kind, identityId) {
    if (!doctrineReturnParent(s, kind, identityId)) return '';
    return identityConversionActionHtml(kind + '-details-return',
      FB.T(kind === 'faith' ? 'Return to parent faith…' : 'Return to parent culture…'),
      FB.T('Review a personal conversion back to the parent. Other followers and local projects stay with the branch. Normal conversion costs and cooldowns apply.'));
  }

  function bindDoctrineReturn(s, kind, identityId) {
    const button = $(kind + '-details-return');
    if (button) button.addEventListener('click', function () {
      UI.showConversionPicker(kind, 'self', doctrineReturnParent(s, kind, identityId));
    });
  }

  function doctrineReturnOption(s, kind, identityId, doctrineId, optionId) {
    const parent = doctrineReturnParent(s, kind, identityId);
    const raw = (kind === 'faith' ? s.faiths : s.cultures) || {};
    return parent && raw[identityId].doctrineBranch === true &&
      FB.doctrineDivergence(s, kind, identityId, parent, doctrineId, optionId).count === 0;
  }

  function doctrineAdoptionHtml(s, kind, identityId, spread) {
    if (!spread) return '';
    let h = '<div class="progressnote" data-doctrine-adoption>' +
      esc(FB.T('Your identity, your tradition’s doctrines, and local population adoption are separate.')) + '</div>';
    if (kind !== 'culture') return h;
    const share = FB.identityTerritoryShare(s, 'culture', identityId, 'player');
    h += kv('Adoption in your recruiting lands', esc(FB.T('{percent}%', {
      percent:Math.round(share * 100)
    })));
    if (FB.canOrganizeRaid(s)) {
      h += kv('Available raiders', esc(FB.T('{count} people', { count:FB.raidMuster(s) })));
    }
    const military = FB.cultureValue(s, identityId, 'doctrines.military').value;
    const units = FBDATA.unitClasses || {};
    for (const id in units) {
      const unit = units[id];
      if (!unit.cultureDoctrine || unit.cultureDoctrine !== military) continue;
      const reason = !FB.unitClassEraAllowed(s, id) ? FB.T('Not fielded in this era')
        : unit.requiresTech && !FB.techRequirementMet(s, unit.requiresTech, 'player')
          ? FB.techRequirementReason(s, unit.requiresTech, 'player') : '';
      h += kv(FB.T(unit.name), esc(FB.unitClassUnlocked(s, id, 'player')
        ? FB.T('Available; strength scales with local adoption')
        : reason || FB.T('Unavailable until people in your recruiting lands adopt this culture')));
    }
    if (FB.cultureValue(s, identityId, 'doctrines.seafaring').value) {
      h += kv('Cultural seafaring', esc(FB.raidHasSupportedSeafaring(s)
        ? FB.T('Available from an adopted departure point')
        : FB.T('Needs followers at a departure point')));
    }
    h += '<p class="progressnote">' + esc(FB.T(
      'Cultural raiding hosts and special companies scale with local adoption; special companies still require their technology. Seafaring requires followers at the departure point. Learning traditions require local dominance at your home settlement or realm capital.')) + '</p>';
    const traditions = FB.techTraditionsForRealm(s).map(function (id) {
      return FB.T(FBDATA.techTraditions[id] ? FBDATA.techTraditions[id].name : id);
    });
    h += kv('Current realm learning traditions', esc(traditions.join(', ')));
    return h;
  }

  function doctrineOptionCardsHtml(s, kind, doctrineId) {
    const identityId = kind === 'faith'
      ? s.chars[s.player.charId].religion : s.chars[s.player.charId].culture;
    const options = FB.doctrineOptions(kind, doctrineId);
    let h = '<div class="gm-list identity-conversion-actions">';
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      if (!FB.doctrineReformSources(s, kind, doctrineId, option.id).length) continue;
      if (doctrineReturnOption(s, kind, identityId, doctrineId, option.id)) {
        h += doctrineReturnAction(s, kind, identityId);
        continue;
      }
      const status = FB.doctrineReformStatus(
        s, kind, doctrineId, option.id);
      const detailId = 'doctrine-option-' + i + '-details';
      const detail = doctrineEffectHtml(s, kind, doctrineId, option) + (status.cooldownDays
        ? '<p><b>' + esc(FB.T('Cost')) + ':</b> ' + esc(doctrineCostText(status)) +
          '<br>' + esc(doctrineFalloutText(status)) + '</p><p class="muted">' + esc(FB.T('Result: {count} from the parent, {relation}.', {
          count:doctrineDepartureText(status.divergence),
          relation:doctrineRelationText(kind, status.relation)
        })) + '<br>' + esc(doctrineSourceText(s, kind, status)) + '</p>' : '') +
        (!status.ok ? '<p>' + esc(status.reason) + '</p>' : '');
      h += '<div class="identity-conversion-action settcard"><button type="button" ' +
        'class="actionbtn" data-doctrine-option="' + esc(option.id) + '"' +
        (status.ok ? '' : ' disabled') + ' aria-describedby="' + esc(detailId) + '">' +
        esc(FB.T(option.name)) + (status.cooldownDays
          ? '<span class="doctrine-action-value">' + esc(FB.T('Cost: {cost}', { cost:doctrineCostText(status) })) + '</span>'
          : '') + '</button><span class="settcard-actions"><button type="button" ' +
        'class="btn small settcard-info" aria-expanded="false" aria-controls="' +
        esc(detailId) + '" title="' + esc(FB.T('Details')) + '" aria-label="' +
        esc(FB.T('Details')) + '">?</button></span><div class="settcard-details ' +
        'identity-conversion-action-details hidden" id="' + esc(detailId) + '">' +
        detail + '</div></div>';
    }
    return h + '</div>';
  }

  UI.showDoctrineReform = function (kind) {
    const s = FB.state;
    const me = s && s.player && s.chars[s.player.charId];
    if (!me || (kind !== 'faith' && kind !== 'culture')) return;
    const identityId = kind === 'faith' ? me.religion : me.culture;
    const definitions = FB.doctrineDefinitions(kind);
    let h = '<p class="progressnote">' + esc(FB.T(
      'The first reform creates a branch and changes only your identity. Later reforms change that branch’s doctrines for all its existing followers. Communities outside the branch join only through conversion projects.')) +
      '</p><p class="progressnote">' + esc(FB.T('Choices come from encountered traditions. Departures cost Popular support; each reform increases later costs and recovery time for this ruler. Restoring a parent doctrine causes no new backlash.')) +
      '</p>' + doctrineBranchStatusHtml(s, kind, identityId) +
      '<div class="gm-list">';
    for (let i = 0; i < definitions.length; i++) {
      const definition = definitions[i];
      const current = FB.doctrineOption(
        s, kind, identityId, definition.id).definition;
      h += '<button type="button" class="actionbtn" data-doctrine-id="' +
        esc(definition.id) + '">' + esc(FB.T(definition.name)) +
        '<span class="doctrine-action-value">' + esc(FB.T(current.name)) +
        '</span></button>';
    }
    h += '</div><div class="gm-footer"><button class="btn" id="doctrine-close">' +
      esc(FB.T('Back')) + '</button></div>';
    openModal(FB.T(kind === 'faith' ? 'Reform Faith' : 'Reform Culture'), h,
      { historyView:true, historyBackRender:function () {
        if (kind === 'faith') UI.showFaithDetails(identityId);
        else UI.showCultureDetails(identityId);
      } });
    const buttons = $('gm-body').querySelectorAll('[data-doctrine-id]');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        UI.showDoctrineOptions(kind,
          buttons[i].getAttribute('data-doctrine-id'));
      });
    }
    $('doctrine-close').addEventListener('click', UI.backModal);
  };

  UI.showDoctrineOptions = function (kind, doctrineId) {
    const s = FB.state;
    const catalog = FBDATA.doctrineCatalogs &&
      FBDATA.doctrineCatalogs[kind];
    const definition = catalog && catalog[doctrineId];
    if (!definition) return;
    const h = doctrineOptionCardsHtml(s, kind, doctrineId) +
      '<div class="gm-footer"><button class="btn" id="doctrine-options-back">' +
      esc(FB.T('Back')) + '</button></div>';
    openModal(FB.T(definition.name), h, {
      historyView:true, noFocus:true,
      historyBackRender:function () { UI.showDoctrineReform(kind); }
    });
    const buttons = $('gm-body').querySelectorAll('[data-doctrine-option]');
    const me = s.chars[s.player.charId];
    bindDoctrineReturn(s, kind, kind === 'faith' ? me.religion : me.culture);
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function () {
        UI.showDoctrineConfirm(kind, doctrineId,
          buttons[i].getAttribute('data-doctrine-option'));
      });
    }
    $('doctrine-options-back').addEventListener('click', UI.backModal);
  };

  UI.showDoctrineConfirm = function (kind, doctrineId, optionId) {
    const s = FB.state;
    const me = s.chars[s.player.charId];
    const currentId = kind === 'faith' ? me.religion : me.culture;
    if (doctrineReturnOption(s, kind, currentId, doctrineId, optionId)) {
      UI.showConversionPicker(kind, 'self', doctrineReturnParent(s, kind, currentId));
      return;
    }
    const status = FB.doctrineReformStatus(s, kind, doctrineId, optionId);
    if (!status.ok) {
      UI.toast(status.reason);
      UI.showDoctrineOptions(kind, doctrineId);
      return;
    }
    const catalog = FBDATA.doctrineCatalogs[kind][doctrineId];
    const options = FB.doctrineOptions(kind, doctrineId);
    let option = null;
    for (let i = 0; i < options.length; i++) {
      if (options[i].id === optionId) option = options[i];
    }
    if (!option) return;
    const adoptionText = status.createsBranch
      ? FB.T('Creates a new branch and changes only your character’s identity. Your household, official realm faith, and local populations keep their current identities. Use conversion or assimilation to bring them into the branch.')
      : FB.T('Changes the existing branch’s doctrines for every current follower, including communities that already adopted it. This does not bring new people into the branch.');
    const h = '<p>' + esc(FB.T('Adopt {doctrine}: {option}?', {
      doctrine:catalog.name, option:option.name
    })) + '</p><div class="decision-cost"><b>' + esc(FB.T('Cost')) + ':</b> ' +
      esc(doctrineCostText(status)) + '<br><b>' + esc(FB.T('Parent relationship')) +
      ':</b> ' + esc(doctrineRelationText(kind, status.relation)) +
      '<br><b>' + esc(FB.T('Total departures')) + ':</b> ' +
      esc(status.divergence) + '<br>' + esc(doctrineFalloutText(status)) +
      '</div>' + doctrineEffectHtml(s, kind, doctrineId, option, true) + '<p class="progressnote">' +
      esc(doctrineSourceText(s, kind, status)) + '</p><p class="progressnote">' +
      esc(adoptionText) + '</p>' + (status.restoresParent
        ? '<p class="progressnote">' + esc(FB.T(
          'With no departures left, your character returns to the original parent identity. Existing followers and territorial projects keep this branch and its doctrines until conversion changes them.')) + '</p>'
        : '') + '<div class="gm-list"><button ' +
      'type="button" class="actionbtn" id="doctrine-confirm">' +
      esc(FB.T('Confirm reform')) + '</button></div><div class="gm-footer">' +
      '<button class="btn" id="doctrine-confirm-back">' + esc(FB.T('Back')) +
      '</button></div>';
    openModal(FB.T('Confirm Doctrine Reform'), h, {
      historyView:true, noFocus:true,
      historyBackRender:function () {
        UI.showDoctrineOptions(kind, doctrineId);
      }
    });
    $('doctrine-confirm').addEventListener('click', function () {
      const identityId = FB.applyDoctrineReform(s, kind, doctrineId, optionId);
      if (!identityId) {
        const live = FB.doctrineReformStatus(s, kind, doctrineId, optionId);
        UI.toast(live.reason || FB.T('The reform could not be completed.'));
        return;
      }
      UI.refresh();
      if (kind === 'faith') UI.showFaithDetails(identityId);
      else UI.showCultureDetails(identityId);
    });
    $('doctrine-confirm-back').addEventListener('click', UI.backModal);
  };

  UI.showCultureDetails = function (cultureId) {
    const s = FB.state;
    const culture = s && FB.cultureOf(cultureId, s);
    if (!culture) return;
    const traditionId = FB.cultureGroup(cultureId, s);
    const tradition = FB.cultureTraditionOf(cultureId, s) || {};
    const icon = tradition.icon || '🌍';
    const traditionName = dt(
      s, 'cultureTradition', traditionId, tradition, 'name');
    const maleNames = (culture.male || []).slice(0, 4).join(', ');
    const femaleNames = (culture.female || []).slice(0, 4).join(', ');
    const spread = s.chars[s.player.charId].culture === cultureId
      ? doctrineHomeSpread(s, 'culture', cultureId) : null;
    const h = panelh('Identity') +
      kv('Current culture', esc(cultureName(s, cultureId))) +
      (culture.parent
        ? kv('Parent culture', esc(cultureName(s, culture.parent))) : '') +
      kv('Regional tradition', esc(icon) + ' ' + esc(traditionName)) +
      panelh('Naming traditions') +
      kv('Dynasty style', esc(cultureDynastyStyleText(culture))) +
      (maleNames ? kv('Men’s names', esc(maleNames)) : '') +
      (femaleNames ? kv('Women’s names', esc(femaleNames)) : '') +
      panelh('Doctrine') + doctrineRowsHtml(s, 'culture', cultureId) +
      doctrineBranchStatusHtml(s, 'culture', cultureId) +
      (spread ? kv('Home settlement followers', esc(FB.T('{percent}%', {
        percent:Math.round(spread.share * 100)
      }))) : '') +
      doctrineAdoptionHtml(s, 'culture', cultureId, spread) +
      panelh('Actions') + '<div class="gm-list identity-conversion-actions">' +
      (s.chars[s.player.charId].culture === cultureId
        ? doctrineReturnAction(s, 'culture', cultureId) : '') +
      identityConversionActionHtml(
        'culture-details-adopt', FB.T('Adopt a new culture…'),
        FB.T('Open the personal or household culture picker.')) +
      (s.chars[s.player.charId].culture === cultureId
        ? identityConversionActionHtml(
          'culture-details-reform', FB.T('Reform cultural doctrines…'),
          FB.T('Spend prestige to establish or reshape a cultural branch.')) : '') +
      (spread && spread.share < 1
        ? identityConversionActionHtml(
          'culture-details-spread', FB.T('Spread to your home settlement…'),
          FB.T('Begin gradual cultural assimilation there; local doctrine benefits grow only as its people adopt the branch.')) : '') +
      '</div>' +
      '<div class="gm-footer"><button class="btn" ' +
      'id="culture-details-close">' + esc(FB.T('Close')) + '</button></div>';
    openModal(icon + ' ' + cultureName(s, cultureId), h);
    bindDoctrineReturn(s, 'culture', cultureId);
    $('culture-details-close').addEventListener('click', UI.closeModal);
    $('culture-details-adopt').addEventListener('click', function () {
      UI.closeModal();
      UI.showConversionPicker('culture');
    });
    const reform = $('culture-details-reform');
    if (reform) reform.addEventListener('click', function () {
      UI.showDoctrineReform('culture');
    });
    const spreadAction = $('culture-details-spread');
    if (spreadAction) spreadAction.addEventListener('click', function () {
      UI.showCountyCommunityProjectPicker(spread.pid, 'culture', {
        settlement:spread.settlement, target:cultureId
      });
    });
  };

  function foundedFaithOriginText(s, religionId, rel, parent, founder,
      origin, founded) {
    const faith = religionName(s, religionId);
    const parentName = parent ? religionName(s, rel.parent) : FB.T('the old faith');
    const founderName = founder ? FB.fullName(founder) : null;
    const placeName = origin ? origin.name : null;
    const date = founded ? FB.T('{season} {year}', {
      season:FB.seasonName(founded.season), year:founded.year
    }) : null;
    if (founderName && placeName && date) {
      return FB.T(
        'In {date}, a new community gathered around {founder} in {place}; from {parent}, {faith} took shape.', {
          date:date, founder:founderName, place:placeName,
          parent:parentName, faith:faith
        });
    }
    if (founderName && date) {
      return FB.T(
        'In {date}, a new community gathered around {founder}; from {parent}, {faith} took shape.', {
          date:date, founder:founderName, parent:parentName, faith:faith
        });
    }
    if (placeName && date) {
      return FB.T(
        'In {date}, {faith} took root in {place} as a new branch of {parent}.', {
          date:date, faith:faith, place:placeName, parent:parentName
        });
    }
    return FB.T('{faith} arose as a new branch of {parent}.', {
      faith:faith, parent:parentName
    });
  }

  UI.showFaithDetails = function (religionId) {
    const s = FB.state;
    const rel = s && FB.faithExists(religionId, s)
      ? FB.religionOf(religionId, s) : null;
    if (!rel) return;
    const parent = rel.parent && FB.religionOf(rel.parent, s);
    const lineage = FB.faithLineage(religionId, s).map(function (id) {
      return religionName(s, id);
    });
    const campaignFounded = rel.founderId !== undefined ||
      rel.originProvinceId !== undefined;
    const founder = rel.founderId !== undefined && s.chars[rel.founderId];
    const origin = rel.originProvinceId && FB.world.byId[rel.originProvinceId];
    const founded = isFinite(rel.createdTurn)
      ? FB.dateAtTurn(s, rel.createdTurn) : null;
    const spread = s.chars[s.player.charId].religion === religionId
      ? doctrineHomeSpread(s, 'faith', religionId) : null;
    let h = '<div class="progressnote">' + esc(campaignFounded
      ? foundedFaithOriginText(
        s, religionId, rel, parent, founder, origin, founded)
      : (parent
        ? FB.T('{faith} is an established branch of {parent}.', {
          faith:religionName(s, religionId),
          parent:religionName(s, rel.parent)
        })
        : FB.T('{faith} is an old and established tradition.', {
          faith:religionName(s, religionId)
        }))) +
      '</div>' + panelh('Identity') +
      kv('Faith', esc(rel.icon) + ' ' + esc(religionName(s, religionId))) +
      kv('Type', esc(campaignFounded ? FB.T('Founded branch') :
        (parent ? FB.T('Established branch') : FB.T('Root tradition')))) +
      (parent ? kv('Parent tradition', esc(religionName(s, rel.parent))) : '') +
      kv('Lineage', esc(lineage.join(' › ')));
    if (rel.desc) {
      h += '<p class="adesc">' + esc(FB.faithDataText(
        s, s.player.charId, religionId, 'desc', {})) + '</p>';
    }
    if (campaignFounded) {
      if (founder) h += kv('Founder', esc(FB.fullName(founder)));
      if (origin) h += kv('Place of origin', esc(origin.name));
      if (founded) {
        h += kv('Founded', esc(FB.T('{season} {year}', {
          season:FB.seasonName(founded.season), year:founded.year
        })));
      }
    }
    if (parent && parent.assignable) {
      const childView = FB.faithRelation(s, religionId, rel.parent);
      const parentView = FB.faithRelation(s, rel.parent, religionId);
      h += panelh('Relations');
      if (childView === parentView) {
        h += kv('Relationship with parent', esc(faithRelationText(childView)));
      } else {
        h += kv('View of parent', esc(faithRelationText(childView))) +
          kv('Parent’s view', esc(faithRelationText(parentView)));
      }
    }
    h += panelh('Authority');
    if (!rel.head) {
      if (parent && parent.head) {
        h += kv('Religious head', esc(FB.T(
          'None — this branch does not recognize the {title}', {
            title:FB.faithDataText(
              s, s.player.charId, rel.parent, 'head.title', {})
          })));
      } else {
        h += kv('Religious head', esc(FB.T('None — no centralized office')));
      }
    } else {
      h += religiousHeadStatusRow(s, religionId) +
        kv('Office tradition', esc(faithRuleSource(
          s, religionId, 'head.officeId')));
    }
    h += panelh('Doctrine') + doctrineRowsHtml(s, 'faith', religionId) +
      doctrineBranchStatusHtml(s, 'faith', religionId);
    if (spread) {
      h += kv('Home settlement followers', esc(FB.T('{percent}%', {
        percent:Math.round(spread.share * 100)
      })));
    }
    h += doctrineAdoptionHtml(s, 'faith', religionId, spread);
    h += panelh('Actions') +
      '<div class="gm-list identity-conversion-actions">' +
      (s.chars[s.player.charId].religion === religionId
        ? doctrineReturnAction(s, 'faith', religionId) : '') +
      identityConversionActionHtml(
        'faith-details-convert', FB.T('Convert your faith…'),
        FB.T('Open the personal, household, or realm faith picker.')) +
      (s.chars[s.player.charId].religion === religionId
        ? identityConversionActionHtml(
          'faith-details-reform', FB.T('Reform religious doctrines…'),
          FB.T('Spend piety to establish or reshape a religious branch.')) : '') +
      (spread && spread.share < 1
        ? identityConversionActionHtml(
          'faith-details-spread', FB.T('Spread to your home settlement…'),
          FB.T('Begin gradual faith conversion there; local institutions change only as its people adopt the branch.')) : '') +
      '</div><div class="gm-footer"><button class="btn" id="faith-details-close">' +
      esc(FB.T('Close')) + '</button></div>';
    openModal(rel.icon + ' ' + religionName(s, religionId), h);
    bindDoctrineReturn(s, 'faith', religionId);
    $('faith-details-close').addEventListener('click', UI.closeModal);
    $('faith-details-convert').addEventListener('click', function () {
      UI.closeModal();
      UI.showConversionPicker('faith');
    });
    const reform = $('faith-details-reform');
    if (reform) reform.addEventListener('click', function () {
      UI.showDoctrineReform('faith');
    });
    const spreadAction = $('faith-details-spread');
    if (spreadAction) spreadAction.addEventListener('click', function () {
      UI.showCountyCommunityProjectPicker(spread.pid, 'faith', {
        settlement:spread.settlement, target:religionId
      });
    });
  };

  let rankDetailsSignature = null;

  function freedomAgreementsHtml(s) {
    const F = FB.riseFreedom;
    return F.agreements(s).map(function (rec) {
      const days = F.daysLeft(s, rec), lord = s.chars[rec.lordId];
      let facts = '', action = '';
      if (rec.price) {
        const pay = F.payStatus(s);
        facts = kv('Paid', esc(FB.T('{money:paid} of {money:price}', { paid:rec.paid, price:rec.price }))) +
          kv('Next part', esc(days >= 0 ? FB.T('Due in {days} days', { days:days })
            : FB.T('Late. {days} days left to pay.', { days:rec.graceDays + days })));
        action = reviewActionsHtml(reviewActionCardHtml({ id:'freedom-pay-part', disabled:!pay.ready,
          label:FB.T('Pay {money:part}', { part:pay.amount }), note:pay.reason, warn:!pay.ready }));
      } else if (rec.serviceDays) {
        facts = kv('Service', esc(FB.T('{days} days left', { days:Math.max(0, days) })));
      } else if (lord) facts = kv('Promised by', esc(FB.fullName(lord)));
      return '<div data-freedom-agreement="' + esc(rec.route) + '">' +
        reviewFactsCard(F.name(s, rec.route), facts) + action + '</div>';
    }).join('');
  }

  /* A path's own list of ways to freedom. An offer made before the household
     changed its path stays open here. */
  function freedomMenuHtml(s, menu, offer) {
    let h = '', petitioned = false;
    menu.forEach(function (row) {
      const petition = row.kind === 'petition', chance = row.kind === 'custom_judgment' || row.kind === 'escape';
      if (FB.colonateTenure(s) && (row.kind === 'escape' || row.kind === 'released_career')) return;
      petitioned = petitioned || petition;
      const card = { label:row.name, note:row.reason || FB.T('Review before deciding'),
        closed:!row.ready && !(petition && offer), detailsId:'freedom-route-details-' + row.route, details:row.text ? '<p>' + esc(row.text) + '</p>' : '' };
      if (row.agreed) card.data = { freedomRoute:row.route };
      else if (row.kind === 'outright') card.id = 'rank-buy-freedom';
      else if (petition) {
        card.id = 'rank-petition-freedom';
        card.disabled = !offer && !row.ready;
      } else card.disabled = chance || !row.ready;
      h += reviewActionCardHtml(card);
    });
    if (offer && !petitioned) h += reviewActionCardHtml({ id:'rank-petition-freedom',
      label:FB.T('Review freedom terms…') });
    return '<div class="gm-list" data-freedom-menu>' + h + '</div>';
  }

  function patronHtml(s) {
    const view = FB.riseFreedom.tieView(s);
    if (!view || !view.patron) return '';
    const terms = view.tie.terms;
    return '<div data-patron-tie>' + reviewFactsCard(FB.T('Patron'),
      reviewPeopleHtml(reviewPersonHtml(view.patron, FB.T('Former master'), null)) +
      kv('Standing', esc(String(Math.floor(view.standing)))) +
      kv('Next duty', esc(FB.T('In {days} days', { days:view.dutyDays })))) +
      reviewActionsHtml(reviewActionCardHtml({ id:'patron-help', label:FB.T('Ask your patron for help'),
        disabled:!!view.helpReason, warn:!!view.helpReason, note:view.helpReason ||
          FB.T('Gives {money:gold} · costs {standing} Standing', { gold:terms.help, standing:terms.helpCost })
      }) + reviewActionCardHtml({ id:'patron-end', label:FB.T('Agree to end the tie'),
        disabled:!!view.endReason, warn:!!view.endReason, note:view.endReason ||
          FB.T('No more duties and no more help')
      })) + '</div>';
  }

  function bindFreedomCards(s) {
    const F = FB.riseFreedom;
    function bind(id, act) {
      const button = $(id);
      if (button) button.addEventListener('click', function () {
        const bound = FB.station.isSerf(s.player, s);
        if (!act(s)) UI.toast(FB.T('Circumstances changed. Review the route again.'));
        else if (bound && !FB.station.isSerf(s.player, s)) {
          UI.closeModal();
          FB.game.passDay({ skipFocus:true });
          return;
        }
        UI.refresh();
        UI.showRankDetails({ replaceView:true });
      });
    }
    bind('freedom-pay-part', F.payPart);
    bind('patron-help', F.askHelp);
    bind('patron-end', F.endByAgreement);
    $('gm-body').querySelectorAll('[data-freedom-route]').forEach(function (button) {
      button.addEventListener('click', function () { UI.showFreedomRoute(button.dataset.freedomRoute); });
    });
  }
  UI.showRankDetails = function (options) {
    options = options || {};
    const s = FB.state;
    if (!s || !s.player) return;
    if (s.start && s.start.onboarding === 'ruler') s.player.flags.tut_ruler_governance = 1;
    const landed = FB.station.isLanded(s.player, s);
    const replacing = !!options.replaceView;
    const oldBody = replacing ? $('gm-body') : null;
    const oldScroll = oldBody ? oldBody.scrollTop : 0;
    const oldFocusNode = replacing && document.activeElement &&
      oldBody && oldBody.contains(document.activeElement)
      ? document.activeElement : null;
    const oldFocus = oldFocusNode ? {
      id:oldFocusNode.id || '',
      tenureHome:oldFocusNode.dataset && oldFocusNode.dataset.tenureHome || '',
      tenureCharacter:oldFocusNode.dataset &&
        oldFocusNode.dataset.tenureCharacter || ''
    } : null;
    let acknowledgeTenure = false;
    let acknowledgeFreedomRoutes = false;
    let acknowledgeOfferTerms = false;
    let h = '<div data-rank-details-surface>';

    if (landed) {
      const direct = (s.player.provs || []).slice();
      const playerRealm = s.realms.player && s.realms.player.alive
        ? s.realms.player : null;
      const realm = playerRealm ? FB.realmTerritory(s, 'player').slice() : [];
      const cap = FB.domainCap(s);
      const seatId = playerRealm && playerRealm.capital
        ? playerRealm.capital : s.player.provinceId;
      const seat = seatId && FB.world.byId[seatId];
      const countyNames = direct.map(function (pid) {
        const province = FB.world.byId[pid];
        return province ? FB.L(province.name) : pid;
      });
      const vassals = FB.playerVassals(s), changing = playerRealm && FB.courtChanges.view(s, 'player');

      h += kv('Rank', esc(FB.styledTitle(s))) +
        kv('Seat', esc(seat ? FB.L(seat.name) : FB.T('None'))) +
        kv('Held directly', esc(ofCountiesText(s, direct.length, cap))) +
        kv('Realm-wide territory', esc(countyCountText(s, realm.length))) +
        kv('Direct {term:vassal.other}', esc(String(vassals.length))) +
        kv('Seasonal tax', esc(FB.T('about {money:gold}', {
          gold:FB.playerTax(s)
        }))) +
        kv('Available levy', esc(FB.T('about {men}', {
          men:menText(s, FB.playerLevy(s))
        }))) +
        (changing ? '<div data-rank-court-change>' + kv('Old religion', esc(religionName(s, changing.from))) +
          kv('New religion', esc(religionName(s, changing.to))) +
          '<button type="button" class="actionbtn" id="rank-court-change">' + esc(FB.T('Court change')) +
          '<span class="adesc">' + esc(changing.back ? FB.T('Your court is turning back to the old religion.')
            : FB.T('Your court is changing to the new religion.')) + '</span></button></div>' : '') +
        (FB.courtChanges.answerCourt(s) ? '<button type="button" class="actionbtn" id="rank-court-answer">' +
          esc(FB.T('Answer your ruler’s court')) + '<span class="adesc">' + esc(FB.T(
          'Your ruler’s court is changing its religion. Follow, stay quiet or resist.')) + '</span></button>' : '') +
        (FB.realmDivision.custom(s, 'player') ? '<button type="button" class="actionbtn" id="rank-realm-division">' +
          esc(FB.T('Your heirs and the realm')) + '<span class="adesc">' + esc(FB.T(
          'Your heirs divide the realm when you die. Set out the shares or name one heir.')) + '</span></button>' : '') +
        (FB.realmDivision.brotherKings(s, 'player').length ? '<button type="button" class="actionbtn" id="rank-brother-kings">' +
          esc(FB.T('Rulers of the divided realm')) + '<span class="adesc">' + esc(FB.T(
          'Your family shares an old realm. Make a pact, protect a child or claim a share.')) + '</span></button>' : '') +
        (FB.kingsWarband.terms(s, 'player') ? '<button type="button" class="actionbtn" id="rank-warband">' +
          esc(FB.T('Your warband')) + '<span class="adesc">' + esc(FB.T(
          'Feast your warriors, reward them and see what they think of you.')) + '</span></button>' : '') +
        (FB.warSpoils.terms(s) ? '<button type="button" class="actionbtn" id="rank-spoils">' +
          esc(FB.T('Share the spoils')) + '<span class="adesc">' + esc(FB.T(
          'Decide who gets what war brings in, or choose a custom that decides for you.')) + '</span></button>' : '') +
        (FB.courtTravel.terms(s) ? '<button type="button" class="actionbtn" id="rank-court-travel">' +
          esc(FB.T('Your travelling court')) + '<span class="adesc">' + esc(FB.T(
          'Move your court to a county that feeds it, or plan where it stays each year.')) + '</span></button>' : '') +
        '<div class="panelh">' + esc(FB.T('Direct demesne')) + '</div>' +
        '<p class="adesc">' + esc(countyNames.length
          ? countyNames.join(' · ')
          : FB.T('No counties are held directly.')) + '</p>';
      if (direct.length > cap) {
        h += '<div class="progressnote warnote">' + esc(FB.T(
          'Over the domain limit by {count}; direct tax and levy are reduced.', {
            count:direct.length - cap
          })) + '</div>';
      }
    } else {
      const settIdx = s.player.homeSettlement || 0;
      const settlements = FB.settlementsOf(s, s.player.provinceId);
      const homeSett = settlements[settIdx] || settlements[0];
      const settName = homeSett ? homeSett.name : FB.T('Unknown');
      const province = FB.world.byId[s.player.provinceId];
      const provinceName = province ? FB.L(province.name) : s.player.provinceId;
      const countyOwnerId = s.owner[s.player.provinceId];
      const countyRealm = countyOwnerId && s.realms[countyOwnerId];
      const countyRuler = countyRealm ? s.chars[countyRealm.ruler] : null;
      const rulerDesc = countyRuler
        ? FB.fullName(countyRuler) + (countyRealm ? ' (' + countyRealm.name + ')' : '')
        : (countyRealm ? countyRealm.name : FB.T('None'));
      let view = null;
      if (FB.station.isSerf(s.player, s)) {
        if (FB.ensureSerfTenure) FB.ensureSerfTenure(s, 'legacy_repair');
        view = FB.tenureView && FB.tenureView(s);
      }
      const homeLink = '<button type="button" class="panel-inline-link" ' +
        'data-tenure-home="' + esc(s.player.provinceId) + '" ' +
        'data-tenure-settlement="' + esc(String(settIdx)) + '">' +
        esc(settName + ', ' + provinceName) + '</button>';

      h += kv('Station', esc(FB.styledTitle(s))) +
        leaderRoleHtml(s, FB.mobile ? FB.mobile.leaderRole(s) : null) +
        kv('Home', homeLink);
      if (view) {
        h += kv(FB.colonateTenure(s) ? 'Estate possessor' : 'Current lord', view.lordId
          ? '<button type="button" class="panel-inline-link tenure-character-link" ' +
            'data-tenure-character="' + esc(view.lordId) + '">' +
            (s.chars[view.lordId] ? FB.faceTag(s.chars[view.lordId], 44, 50) : '') +
            esc(view.lordName) + '</button>'
          : esc(view.lordName));
      } else {
        h += kv('Local ruler', esc(rulerDesc));
      }
      if (view && FB.colonateTenure(s)) h += kv('County controller', esc(view.controllerName));

      let homeInfo = '';
      if (FB.station.isSerf(s.player, s)) {
        homeInfo = FB.colonateTenure(s) ? FB.T(
          'Your household is registered on this estate. Crop shares and rent accounts continue until release, independently of the county controller.') : FB.T(
          'Your household is bound to this home; customary service appears as events when it needs your decision.');
      } else if (FB.station.isFreeholder(s.player, s)) {
        homeInfo = FB.T('Your household lives here as free commoners.');
      } else {
        homeInfo = FB.T('Your gentle household holds its local estate here.');
      }
      if (FB.station.isSerf(s.player, s)) {
        if (view) {
          h += '<section class="serf-tenure" data-serf-tenure>';
          acknowledgeTenure = true;
          acknowledgeFreedomRoutes = true;
          h += '<p class="adesc" data-tenure-summary>' + esc(homeInfo) + '</p>';
        }
        const petition = view && view.freedom
          ? view.freedom.petition : null;
        const offer = view && view.freedom ? view.freedom.offer : null;
        const purchase = view && view.freedom
          ? view.freedom.purchase : null;
        const freedomQuote = purchase
          ? purchase.quote : FB.freedomPurchaseQuote(s);
        let petitionReason = petition ? petition.reason
          : FB.T('No current lord can receive the petition.');
        if (petition && petition.needsStanding) {
          petitionReason = FB.T(
            'Build Standing with your current lord before petitioning.');
        }
        const menu = FB.riseFreedom.menu(s);
        h += '<div class="freedom-routes" data-freedom-routes ' +
          'data-serf-freedom-routes>' +
          '<div class="panelh">' + esc(FB.T('Freedom')) + '</div>' + freedomAgreementsHtml(s) +
          (menu ? '' : kv('Buy freedom outright', esc(FB.T('{money:price}', {
            price:freedomQuote.price
          }))));
        if (offer) {
          if (offer.status === 'offered') acknowledgeOfferTerms = true;
          const offerService = offer.serviceDays
            ? FB.T('{days} days', { days:offer.serviceDays })
            : FB.T('None');
          const offerPrice = esc(FB.T('{money:price}', {
            price:offer.price
          }));
          h += '<div data-freedom-offer data-serf-offer>' +
            '<div class="panelh">' + esc(offer.status === 'service'
              ? FB.T('Freedom agreement') : FB.T('Current offer')) + '</div>' +
            '<div data-freedom-offer-price>' +
              (offer.status === 'service'
                ? kv('Paid', offerPrice) : kv('Price', offerPrice)) + '</div>' +
            '<div data-freedom-offer-service>' +
              kv('Service', esc(offerService)) + '</div>' +
            (offer.status === 'offered'
              ? '<div data-freedom-offer-expiry>' +
                kv('Expires', esc(offer.expiryLabel)) + '</div>'
              : '') +
            (!offer.acceptanceReady && offer.status === 'offered'
              ? '<p class="warnote">' + esc(offer.acceptanceReason) + '</p>'
              : '') + '</div>';
          if (offer.status === 'service') {
            h += '<div class="progressnote" data-freedom-service-progress>' +
              esc(FB.T('Final service ends {date}; {days} days remain.', {
                date:offer.serviceEndLabel,
                days:offer.serviceDaysRemaining
            })) + '</div>';
          }
        }
        if (menu) h += freedomMenuHtml(s, menu, offer) + '</div>';
        else h += '<div class="gm-list"><button type="button" class="actionbtn" id="rank-buy-freedom">' +
          esc(FB.T('Purchase freedom')) + '</button>' +
          '<button type="button" class="actionbtn" id="rank-petition-freedom"' +
          (offer || (petition && petition.ready) ? '' : ' disabled') + '>' +
          esc(offer ? FB.T('Review freedom terms…') :
            FB.T('Ask for terms')) + '</button></div>' +
          (petition && !petition.ready
            ? '<p class="adesc" data-freedom-petition-reason>' +
              esc(petitionReason) + '</p>' : '') + '</div>';
        if (view && FB.colonateTenure(s)) {
          h += reviewFactsCard(FB.T('Registered tenancy'),
            kv('Terms', esc(view.archetypeSummary)) +
            kv('Rights', esc(view.rights.map(function (r) { return r.name; }).join(' · '))) +
            view.duties.map(function (d) { return kv(d.name, esc(d.dateFull)); }).join('') +
            kv('Ownership', esc(FB.T('Estate use only; release grants no plots.'))));
          const routes = [
            { id:'military_service', label:FB.T('Review military release…') },
            { id:'ordination', label:FB.T('Review ordination consent…') },
            { id:'flight', label:FB.T('Review flight risks…') }
          ].filter(function (route) { return FB.riseFreedom.offered(s, route.id); });
          h += '<div class="gm-list">';
          routes.forEach(function (route) {
            const status = FB.colonateReleaseStatus(s, route.id);
            h += reviewActionCardHtml({ data:{ colonateRoute:route.id }, label:route.label,
              note:status.ready ? FB.T('Review before deciding') : status.reason,
              closed:!status.ready });
          });
          h += '</div>';
        }
        if (view && view.pendingTransition) {
          h += '<div class="progressnote" data-serf-authority-review>' +
            esc(FB.T(
              'Your household terms are under review.')) +
            '</div>';
        }
        if (view) h += '</section>';
      } else {
        h += '<p class="adesc">' + esc(homeInfo) + '</p>';
      }
    }
    h += patronHtml(s) + '</div><div class="gm-footer"><button class="btn" id="rank-details-close">' +
      esc(FB.T('Close')) + '</button></div>';
    const rankModalOptions = replacing ? { replaceView:true, noFocus:true } : options.historyView
      ? { historyView:true, historyBackRender:options.historyBackRender } : {};
    // A colonus household's sheet explains its tenure in the Guide.
    if (!landed && FB.colonateTenure && FB.colonateTenure(s)) {
      rankModalOptions.guide = { id:'colonate-guide', entry:'colonate-tenancy', label:FB.T('Guide: the colonate') };
    }
    openModal(FB.T(landed ? 'Realm & demesne' : 'Station & home'), h, rankModalOptions);
    rankDetailsSignature = FB.serfTenurePresentationSignature
      ? FB.serfTenurePresentationSignature(s) : null;
    FB.paintFaces($('gm-body'), s);
    bindFreedomCards(s);
    const leaderCommand = $('rank-leader-command');
    // The command sheet joins the modal history, so Back returns here.
    if (leaderCommand) leaderCommand.addEventListener('click', function () {
      UI.showMobileConfederation(leaderCommand.getAttribute('data-leader-realm'));
    });
    const freedomPurchase = $('rank-buy-freedom');
    document.querySelectorAll('[data-colonate-route]').forEach(function (button) {
      button.addEventListener('click', function () {
        UI.showColonateRelease(button.dataset.colonateRoute);
      });
    });
    if (freedomPurchase) freedomPurchase.addEventListener('click', function () {
      UI.showFreedomPurchase();
    });
    const freedomPetition = $('rank-petition-freedom');
    if (freedomPetition) freedomPetition.addEventListener('click', function () {
      if (UI.showFreedomPetition) UI.showFreedomPetition();
    });
    document.querySelectorAll('.tenure-character-link').forEach(function (button) {
      button.addEventListener('click', function () {
        UI.showCharModal(button.dataset.tenureCharacter, {
          view:'rank-details', focusCharacterId:button.dataset.tenureCharacter
        });
      });
    });
    document.querySelectorAll('[data-tenure-home]').forEach(function (button) {
      button.addEventListener('click', function () {
        UI.showSettlement(button.dataset.tenureHome,
          Number(button.dataset.tenureSettlement) || 0, {
            historyView:true, historyBack:true,
            historyBackRender:UI.showRankDetails
          });
      });
    });
    const courtChange = $('rank-court-change');
    if (courtChange) courtChange.addEventListener('click', function () {
      UI.showCourtChange(null, function () { UI.showRankDetails(); });
    });
    const courtAnswer = $('rank-court-answer');
    if (courtAnswer) courtAnswer.addEventListener('click', function () {
      UI.showCourtChange(null, function () { UI.showRankDetails(); }, true);
    });
    const realmDivision = $('rank-realm-division');
    if (realmDivision) realmDivision.addEventListener('click', function () {
      UI.showRealmDivision(null, function () { UI.showRankDetails(); });
    });
    const brotherKings = $('rank-brother-kings');
    if (brotherKings) brotherKings.addEventListener('click', function () {
      UI.showBrotherKings(null, function () { UI.showRankDetails(); });
    });
    const rankWarband = $('rank-warband');
    if (rankWarband) rankWarband.addEventListener('click', function () {
      UI.showWarband(null, function () { UI.showRankDetails(); });
    });
    const rankSpoils = $('rank-spoils');
    if (rankSpoils) rankSpoils.addEventListener('click', function () {
      UI.showSpoils(null, function () { UI.showRankDetails(); });
    });
    const rankCourtTravel = $('rank-court-travel');
    if (rankCourtTravel) rankCourtTravel.addEventListener('click', function () {
      UI.showTravellingCourt(null, function () { UI.showRankDetails(); });
    });
    $('rank-details-close').addEventListener('click', UI.closeModal);
    /* Building a sheet stays a pure state read. Once the mounted surface has
       actually reached the user, persist only its semantic teaching flags. */
    if (UI.acknowledgeHint && (acknowledgeTenure ||
        acknowledgeFreedomRoutes || acknowledgeOfferTerms)) {
      setTimeout(function () {
        if ($('genmodal').classList.contains('hidden') ||
            !$('gm-body').querySelector('[data-rank-details-surface]')) return;
        if (acknowledgeTenure) UI.acknowledgeHint('serf_tenure');
        if (acknowledgeFreedomRoutes) {
          UI.acknowledgeHint('serf_freedom_routes');
        }
        if (acknowledgeOfferTerms) UI.acknowledgeHint('serf_offer_terms');
      }, 0);
    }
    if (!replacing) {
      /* Rank details historically opens on its Close control. Preserve that
         modal contract now that linked home and character controls precede it. */
      setTimeout(function () {
        const close = $('rank-details-close');
        if (close && !$('genmodal').classList.contains('hidden')) {
          close.focus({ preventScroll:true });
        }
      }, 0);
    }
    if (replacing) {
      $('gm-body').scrollTop = oldScroll;
      setTimeout(function () {
        let target = oldFocus && oldFocus.id ? $(oldFocus.id) : null;
        const controls = $('gm-body').querySelectorAll(
          '[data-tenure-home], [data-tenure-character]');
        for (let i = 0; !target && oldFocus && i < controls.length; i++) {
          if ((oldFocus.tenureHome &&
              controls[i].dataset.tenureHome === oldFocus.tenureHome) ||
              (oldFocus.tenureCharacter &&
              controls[i].dataset.tenureCharacter ===
                oldFocus.tenureCharacter)) target = controls[i];
        }
        if (target && $('gm-body').contains(target)) {
          target.focus({ preventScroll:true });
        } else {
          $('genmodal').focus({ preventScroll:true });
        }
      }, 0);
    }
  };

  UI.refreshSerfTenureSheet = function () {
    const modal = $('genmodal');
    if (!modal || modal.classList.contains('hidden') ||
        !$('gm-body').querySelector('[data-rank-details-surface]') ||
        !$('gm-body').querySelector('[data-serf-tenure]') ||
        !$('eventmodal').classList.contains('hidden') ||
        !FB.serfTenurePresentationSignature) return false;
    const next = FB.serfTenurePresentationSignature(FB.state);
    if (next === rankDetailsSignature) return false;
    UI.showRankDetails({ replaceView:true });
    return true;
  };

  function selfHouseholdStandardsHtml(parts) {
    let h = '<div class="kv self-household-standards"><span>' +
      esc(FB.T('Active household standards')) + '</span><b>';
    for (const part of parts) {
      h += '<span class="household-standard-summary-item">' + esc(part) + '</span>';
    }
    return h + '</b></div>';
  }

  function renderChar() {
    const s = FB.state, me = s.chars[s.player.charId];
    const rel = FB.religionOf(me.religion, s), cul = FB.cultureOf(me.culture);
    const titles = FB.playerTitles(s);
    const titleCount = titles.high.length + titles.counties.length;
    const items = FB.itemList(s);
    const standardSummaryParts = householdStandardsSummaryParts(s);
    const betrothalStatus = FB.betrothalBreakStatus
      ? FB.betrothalBreakStatus(s, me) : null;
    const leaderRole = FB.mobile ? FB.mobile.leaderRole(s) : null;
    const personalRank = FB.station.personalRank(s);
    const houseRow = me.dyn
      ? '<div class="kv dynasty-house-row"><span>' + esc(FB.T('House')) +
        '</span><span class="dynasty-house-value"><b>' + esc(me.dyn) +
        '</b><button type="button" class="panel-inline-icon-button" ' +
        'id="self-rename-house" aria-label="' + esc(FB.T('Rename house')) +
        '" title="' + esc(FB.T('Rename house')) + '"><span aria-hidden="true">&#x270e;</span>' +
        '</button></span></div>'
      : kv('House', esc(FB.T('None')));
    let h =
      '<div class="panelh self-name">' + esc(FB.fullName(me)) + '</div>' +
      '<div class="self-overview"><div class="self-portrait-tools">' +
      '<button type="button" class="self-portrait-button" id="self-equipment-portrait" ' +
      'aria-label="' + esc(FB.T('Equip items…')) + '" title="' +
      esc(FB.T('Equip items…')) + '"><canvas id="selfportrait" class="pface" data-cid="' +
      me.id + '" width="' + Math.round(88 * FB.portraitDpr) + '" height="' +
      Math.round(100 * FB.portraitDpr) +
      '" style="width:88px;height:100px" aria-hidden="true"></canvas></button>' +
      '<button type="button" class="btn portrait-equip" id="self-equipment" ' +
      'data-action-id="self-equipment">' + esc(FB.T('Equip items…')) + '</button>' +
      '</div><div class="self-overview-skills">' + panelh('Skills') + skillBars(me) +
      '</div></div>' +
      panelh('Traits') + traitChips(s, me, true) +
      '<div class="self-details-divider" aria-hidden="true"></div>' +
      kv('Rank', rankDetailsLink(s)) +
      personalRoleRow(s, personalRank, leaderRole) +
      papalOfficeHtml(s, me) +
      selfLiveValueRow('age', 'Age', FB.ageOf(me, s.date.year)) +
      kv('Culture', cultureDetailsLink(s, me.culture, 'self-culture-details')) +
      kv('Faith', faithDetailsLink(s, me.religion, 'self-faith-details')) +
      religiousHeadStatusRow(s, me.religion) +
      (FB.playerExcommunicated && FB.playerExcommunicated(s)
        ? kv('Church standing', esc(FB.T('Excommunicated'))) : '') +
      selfLiveValueRow('health', 'Health',
        Math.round(me.health) + ' / 10 · ' + healthWord(me.health)) +
      ailmentChips(s, me) +
      (s.player.liege ? kv('Standing with your {term:liege}',
        standingSpan(FB.standingOf(s, {
          kind:'realm', id:s.player.liege
        }))) : '') +
      (titleCount ? selfSectionHtml('titles', 'Titles', titleCount, titleRows(s, titles)) : '') +
      dynasticStatusRows(s, me) +
      (betrothalStatus && betrothalStatus.ready
        ? kv('Betrothal', '<button type="button" class="linklike" ' +
          'id="self-betrothed-person">' + esc(FB.T('Promised to {name}', {
            name:FB.fullName(betrothalStatus.partner)
          })) + '</button>')
        : '') +
      selfSectionHtml('possessions', 'Possessions', items.length, itemChips(s, items)) +
      panelh('Dynasty') +
      houseRow +
      kv('Generation', (s.generation || 1));
    /* A landless head of a following is shown by that role, and a person with
       a rank of their own held without land by that rank, not by the trade. */
    const noTrade = !!leaderRole || !!personalRank;
    const livelihood = livelihoodNote(s, me, true, noTrade);
    if (livelihood || !noTrade) h += panelh('Livelihood') + livelihood;
    const service = FB.householdServiceRecord(s);
    if (service && service.status !== 'ended') h += '<button type="button" class="actionbtn" id="self-service">' +
      esc(FB.T('Work — {office}', {office:FB.householdServiceName(s, service.roleId)})) +
      '<span class="adesc" data-self-service-days>' + esc(FB.T('{days} working days in this role', {
        days:FB.householdServiceProgress(s).roleDays
      })) + '</span><span class="adesc">' +
      esc(FB.T('Review household service…')) + '</span></button>';
    if (betrothalStatus && betrothalStatus.ready) {
      h += '<button class="actionbtn" id="self-break-betrothal">💔 ' +
        esc(FB.T('Break betrothal…')) + '<span class="adesc">' +
        esc(FB.T(
          'End this pledge without spending a day; any paid dowry is not returned.')) +
        '</span></button>';
    }
    if (FB.hasBishopric && FB.hasBishopric(s, me)) {
      h += '<button class="actionbtn" id="self-bishopric">⛪ ' +
        esc(FB.T('Open the Bishopric')) +
        '<span class="adesc">' + esc(FB.T(
          'Review the see, temporalities, episcopal powers, investiture, and Cardinal requirements.')) +
        '</span></button>';
    }
    if (FB.abbeyAccess && FB.abbeyAccess(s)) {
      h += '<button type="button" class="actionbtn" id="self-abbeys">⛪ ' +
        esc(FB.T('Abbeys and patronage…')) + '<span class="adesc">' + esc(FB.T(
          'Found or endow a religious house, seek an abbacy, and govern its estates, residents and privileges.')) +
        '</span></button>';
    }
    if (standardSummaryParts.length) {
      h += selfHouseholdStandardsHtml(standardSummaryParts);
    }
    if (FB.ageOf(me, s.date.year) < 16) {
      h += panelh('Upbringing') + upbringingNote(s, me) +
        '<button class="actionbtn" id="self-edufocus">🎓 Choose your education focus…' +
        '<span class="adesc">Direct your formative years toward one art.</span></button>' +
        '<button class="actionbtn" id="self-tutor">🧑‍🏫 Choose schooling or a tutor…' +
        '<span class="adesc">Instruction raises your yearly learning chance; paid lessons charge each season.</span></button>';
    }
    const box = $('tab-char');
    if (!replacePanelMarkup('self', box, h)) {
      FB.paintFaces(box, s);
      bindSelfWorkButton();
      return;
    }
    FB.localizeTree(box);
    FB.paintFaces(box, s);
    bindFaithDetails(box);
    bindCultureDetails(box);
    bindSelfWorkButton();
    const rankDetails = $('self-rank-details');
    if ($('self-service')) $('self-service').onclick = function () { UI.showHouseholdService(); };
    if (rankDetails) rankDetails.addEventListener('click', UI.showRankDetails);
    const equipmentTriggers = box.querySelectorAll(
      '#self-equipment-portrait, #self-equipment');
    for (let i = 0; i < equipmentTriggers.length; i++) {
      equipmentTriggers[i].addEventListener('click', function () {
        UI.showEquipmentModal(me.id, 'close');
      });
    }
    const sectionToggles = $('tab-char').querySelectorAll('[data-self-section]');
    for (let i = 0; i < sectionToggles.length; i++) {
      sectionToggles[i].addEventListener('click', function () {
        const id = sectionToggles[i].getAttribute('data-self-section');
        selfSectionsOpen[id] = !selfSectionsOpen[id];
        renderChar();
        const next = $('tab-char').querySelector('[data-self-section="' + id + '"]');
        if (next) next.focus({ preventScroll:true });
      });
    }
    const skillLinks = $('tab-char').querySelectorAll('[data-guide-skill]');
    for (let i = 0; i < skillLinks.length; i++) {
      skillLinks[i].addEventListener('click', function () {
        UI.showGuideEntry('skill-' + skillLinks[i].dataset.guideSkill, {
          closeToGame:true
        });
      });
    }
    const sef = $('self-edufocus');
    if (sef) sef.addEventListener('click', function () {
      UI.showEduFocus(me.id, { view:'self' });
    });
    const stu = $('self-tutor');
    if (stu) stu.addEventListener('click', function () {
      UI.showTutorPick(me.id, { view:'self' });
    });
    const bishopric = $('self-bishopric');
    if (bishopric) bishopric.addEventListener('click', UI.showBishopric);
    const abbeys = $('self-abbeys');
    if (abbeys) abbeys.addEventListener('click', function () { UI.showAbbeys(); });
    const betrothedPerson = $('self-betrothed-person');
    if (betrothedPerson) betrothedPerson.addEventListener('click', function () {
      UI.showCharModal(betrothalStatus.partner.id, { view:'self' });
    });
    const breakBetrothal = $('self-break-betrothal');
    if (breakBetrothal) breakBetrothal.addEventListener('click', function () {
      UI.showBreakBetrothal(me.id);
    });
    const srh = $('self-rename-house');
    if (srh) srh.addEventListener('click', UI.showRenameHouse);
    const titleLinks = box.querySelectorAll('[data-title-pid]');
    for (let i = 0; i < titleLinks.length; i++) {
      titleLinks[i].addEventListener('click', function () {
        const pid = this.getAttribute('data-title-pid');
        if (pid && FB.world && FB.world.byId[pid]) {
          if (FB.map && FB.map.centerOn) {
            FB.map.centerOn(pid, 2.0);
          }
          UI.selectProvince(pid);
        }
      });
    }
  }

  /* Self-tab Dynasty panel: rename the player's house. A validation failure
     keeps the dialog open and shows the reason; on success the news entry
     toasts itself and every surface re-renders from the rewritten dyn
     strings (crests included — they seed from the dyn). */
  UI.showRenameHouse = function () {
    const s = FB.state;
    const me = s && s.player && s.chars[s.player.charId];
    if (!me || !me.dyn) return;
    const reasons = {
      empty: FB.T('Enter a house name.'),
      unchanged: FB.T('That is already the name of your house.'),
      short: FB.T('A house name needs at least two letters.'),
      long: FB.T('A house name can be at most twenty letters long.'),
      chars: FB.T('Use only letters, spaces, hyphens, and apostrophes.')
    };
    openModal(FB.T('Rename house'),
      '<p class="adesc">' + esc(FB.T(
        'Your house name follows every member of your dynasty. Personal names and patronymics are unchanged.')) +
      '</p>' +
      '<div class="evname"><label>' + esc(FB.T('House name')) + ' ' +
      '<input id="rename-house-name" type="text" maxlength="20"></label></div>' +
      '<p class="adesc" id="rename-house-err" role="alert"></p>' +
      reviewActionsHtml(reviewActionCardHtml({ label:FB.T('Rename'), note:reasons.unchanged,
        disabled:true, data:{ renameHouse:'confirm' } })));
    const inp = $('rename-house-name');
    const rename = $('gm-body').querySelector('[data-rename-house="confirm"]');
    const note = rename.querySelector('.adesc');
    inp.value = me.dyn;
    // The act stays closed, with the reason on it, until the name is a new one.
    function update() {
      const same = FB.validateHouseName(inp.value, me.dyn).reason === 'unchanged';
      rename.disabled = same;
      note.textContent = same ? reasons.unchanged : '';
      $('rename-house-err').textContent = '';
    }
    function confirmRename() {
      if (rename.disabled) return;
      const res = FB.renameHouse(s, inp.value);
      if (!res.ok) {
        $('rename-house-err').textContent = reasons[res.reason] || reasons.chars;
        inp.focus();
        inp.select();
        return;
      }
      UI.closeModal();
      if (UI.mapDirty) UI.mapDirty();
      UI.refresh();
    }
    rename.addEventListener('click', confirmRename);
    inp.addEventListener('input', update);
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        confirmRename();
      }
    });
    if (!FB.isTouch) {
      inp.focus();
      inp.select();
    }
  };

  function charRow(s, c, meta, stats, liveAgeKind) {
    const standing = FB.standingOf(s, { kind:'character', id:c.id });
    let mid = '<span class="cname">' + esc(FB.fullName(c)) +
      '</span><br><span class="cmeta"' + (liveAgeKind
        ? ' data-live-kin-age="' + esc(liveAgeKind) +
          '" data-live-age-cid="' + esc(c.id) + '"' : '') + '>' +
      esc(meta) + '</span>';
    if (stats) {
      let sk = '';
      for (const k of FB.SKILLS) {
        sk += '<span title="' + esc(FB.skillName(k)) + '">' +
          FB.SKILL_ICONS[k] + FB.skillOf(c, k) + '</span> ';
      }
      mid += '<br><span class="cmeta">' + sk.trim() + '</span>';
    }
    return '<div class="charrow" data-cid="' + c.id + '" title="' +
      esc(FB.T('See their sheet and your dealings with them')) + '">' +
      FB.faceTag(c, 44, 50) +
      '<span>' + mid + '</span>' +
      '<span class="cop ' + standingClass(standing) + '">' +
      esc(standingValue(standing)) + '</span></div>';
  }

  function childKinMeta(s, child) {
    const age = FB.ageOf(child, s.date.year);
    const meta = [
      FB.T(child.sex === 'm' ? 'Son' : 'Daughter'),
      FB.T('age {age}', { age:age })
    ];
    if (age < 16 && child.edu && child.edu.focus) {
      meta.push('🎓 ' + FB.skillName(child.edu.focus));
    }
    if (child.betrothedId && s.chars[child.betrothedId] &&
        !s.chars[child.betrothedId].dead) {
      meta.push(FB.T('🤝 betrothed'));
    }
    return meta.join(' · ');
  }

  function refreshLiveKinValues() {
    const s = FB.state;
    const panel = $('tab-family');
    if (!s || !panel || panel.offsetParent === null) return;
    const familyRevision = FB.familyRevision ? FB.familyRevision() : 0;
    /* Births, deaths, marriages, succession, and other relationship changes
       alter the rows themselves. Promote only those live ticks to a complete
       Kin render; unchanged days retain the mounted tree and listeners. */
    if (kinRenderedState !== s ||
        kinRenderedFamilyRevision !== familyRevision) {
      renderFamily();
      return;
    }
    const ages = panel.querySelectorAll('[data-live-kin-age][data-live-age-cid]');
    for (let i = 0; i < ages.length; i++) {
      const character = s.chars[ages[i].getAttribute('data-live-age-cid')];
      if (!character || character.dead) continue;
      ages[i].textContent = ages[i].getAttribute('data-live-kin-age') === 'child'
        ? childKinMeta(s, character)
        : FB.T('Age {age}', { age:FB.ageOf(character, s.date.year) });
    }
  }

  function relationText(s, c) {
    const me = s.chars[s.player.charId];
    if (c.id === me.spouseId || c.spouseId === me.id) {
      return FB.T('Your spouse');
    }
    if (me.fatherId === c.id) return FB.T('Your father');
    if (me.motherId === c.id) return FB.T('Your mother');
    const descendantKind = FB.playerDescendantKind(s, c.id);
    if (descendantKind === 'child') return FB.T('Your child');
    if (descendantKind === 'grandchild') {
      return FB.T(c.sex === 'f' ? 'Your granddaughter' : 'Your grandson');
    }
    const kinRelation = FB.kinOf(s).byId[c.id];
    if (kinRelation === 'Brother' || kinRelation === 'Sister') {
      return FB.T('Your sibling');
    }
    if (s.player.courtingId === c.id) return FB.T('Courting');
    if (s.roles.lord === c.id) return FB.T('Your lord');
    if (s.roles.steward === c.id) return FB.T('The lord’s steward');
    if (s.roles.priest === c.id) {
      return FB.T('Your {cleric}', { cleric: FB.holyWord(me.religion) });
    }
    if (s.roles.friend === c.id) return FB.T('Your friend');
    if (s.roles.rival === c.id) return FB.T('Your rival');
    return null;
  }
  function maritalText(s, c) {
    return FB.T(FB.spouseSnapshot(s, c) ? 'Married' : 'Unwed');
  }

  /* whose banner a character marches under: home county, the realm holding
     it, and that realm's coat of arms (the same seed the liege sheet uses) */
  function homeLineHtml(s, c) {
    const pid = FB.homeOf(s, c);
    const pr = pid && FB.world.byId[pid];
    if (!pr) return '';
    const hid = (s.holder && s.holder[pid]) || s.owner[pid];
    let crest = '';
    const parts = [FB.T('of {province}', { province: pr.name })];
    if (hid === 'player') {
      const me = s.chars[s.player.charId];
      crest = FB.crestTag(me.dyn || me.name, 14, 16);
      parts.push((s.realms.player && s.realms.player.alive)
        ? s.realms.player.name : FB.T('your lands'));
      const lr = s.player.liege && s.realms[s.player.liege];
      if (lr) parts.push(FB.T('sworn to {realm}', { realm: lr.name }));
    } else if (hid && s.realms[hid] && s.realms[hid].alive) {
      const r = s.realms[hid];
      crest = FB.crestTag(hid, 14, 16);
      parts.push(r.name);
      if (r.liege === 'player') parts.push(FB.T('sworn to you'));
      else if (r.liege && s.realms[r.liege]) {
        parts.push(FB.T('sworn to {realm}', { realm: s.realms[r.liege].name }));
      }
    }
    return '<div class="ccmeta">' + crest + esc(parts.join(' · ')) + '</div>';
  }
  function royalLineHtml(s, c) {
    if (!c.royalLine) return '';
    const r = s.realms[c.royalLine.realmId];
    const succession = r && r.succession;
    if (!r) return '';
    let status = FB.T('in the succession');
    if (succession && succession.rulerMemberId === c.royalLine.memberId) {
      status = FB.T('reigning ruler');
    } else if (succession && succession.heirId === c.royalLine.memberId) {
      status = FB.T('designated heir');
    }
    return '<div class="ccmeta">' + esc(FB.T('👑 Royal line of {realm} · {status}', {
      realm: r.name, status: status
    })) + '</div>';
  }

  function papalOfficeHtml(s, c) {
    if (!FB.papalOfficeOf) return '';
    const office = FB.papalOfficeOf(s, c);
    if (!office) return '';
    const papacy = FB.papacyState(s);
    const obedience = papacy && papacy.obediences &&
      papacy.obediences[office.obedienceId];
    if (office.office === 'pope') {
      return '<div class="ccmeta">' + esc(FB.T(
        '⛪ {pope} · {obedience} obedience', {
          pope:FB.papalDisplayName(s, c),
          obedience:obedience && obedience.roman
            ? FB.T('Roman') : FB.T('rival')
        })) + '</div>';
    }
    const blocDef = (FBDATA.papacy.blocs || []).filter(function (row) {
      return row.id === office.bloc;
    })[0];
    return '<div class="ccmeta">' + esc(FB.T(
      '⛪ {order} of {church} · {bloc} bloc', {
        order:SH.papalDefinitionText(s, 'papalCardinalOrder',
          FBDATA.papacy.cardinalOrders, office.order, 'name',
          'Cardinal'),
        church:office.titleChurch || '',
        bloc:SH.papalDefinitionText(s, 'papalCardinalBloc',
          FBDATA.papacy.blocs, office.bloc, 'name',
          blocDef ? blocDef.name : office.bloc || '')
      })) + '</div>';
  }

  UI.realmCardHtml = function (s, rid) {
    const realm = rid && s.realms[rid];
    if (!realm || !realm.alive) return '';
    const standing = FB.standingOf(s, { kind:'realm', id:rid });
    const relations = [];
    if (FB.areAllied(s, 'player', rid)) relations.push(FB.T('Defensive ally'));
    if (s.pacts && s.pacts[rid] > s.turn) relations.push(FB.T('Peace pact'));
    if (!relations.length) relations.push(FB.T('No compact'));
    const stance = FB.foreignPolicyStance(s, rid);
    if (stance > 0) {
      relations.push(FB.T('Improve direction'));
    } else if (stance < 0) {
      relations.push(FB.T('Provoke direction'));
    } else if (FB.isForeignPolicyTarget(s, rid)) {
      relations.push(FB.T('Neutral direction'));
    }
    return '<div class="charcard realmcard" data-realm-context="' + esc(rid) + '">' +
      FB.crestTag(rid, 48, 56) +
      '<div><div class="ccname">' + esc(realm.ruler.name) + '</div>' +
      '<div class="ccmeta">' + esc(FB.T('{title} of {realm}', {
        title:FB.realmRankTitle(s, realm), realm:realm.name
      })) + '</div>' +
      '<div class="ccmeta"><span class="' + standingClass(standing) + '">' +
      esc(FB.T('Standing {standing}', {
        standing:standingText(standing)
      })) + '</span> · ' + esc(relations.join(' · ')) +
      '</div></div></div>';
  };

  UI.charCardHtml = function (s, c, clickable, groupedTraits, options) {
    options = options || {};
    const rel = FB.religionOf(c.religion, s), cul = FB.cultureOf(c.culture);
    const house = c.dyn ? FB.crestTag(c.dyn, 18, 21) : ''; // a house bears arms
    const playerRole = c.id === s.player.charId && FB.mobile ? FB.mobile.leaderRole(s) : null;
    /* A rank held without land is shown first; a headed following follows. */
    const personalTitle = c.id === s.player.charId && FB.station.personalRank(s) ? FB.styledTitle(s) : '';
    let sk = '';
    for (const k of FB.SKILLS) {
      const value = FB.skillSnapshot
        ? FB.skillSnapshot(s, c, k) : FB.skillOf(c, k);
      sk += FB.skillName(k) + ' ' + value + ' · ';
    }
    sk = sk.slice(0, -3);
    const tr = traitChips(s, c, !!groupedTraits);
    // treasures the player has gifted them, worn where callers can see
    let itc = '';
    if (c.items && c.items.length && c.id !== s.player.charId) {
      for (const ref of c.items) {
        const item = FB.resolveItemReadOnly(s, ref);
        if (item) {
          itc += '<span class="traitchip" data-itemview="' + esc(ref) + '">' +
            item.def.icon + ' ' + esc(FB.itemNameReadOnly(s, ref)) + '</span>';
        }
      }
    }
    // the dead are remembered, not met: dates and deeds, no dealings
    if (c.dead) {
      const life = c.died !== undefined ?
        FB.T('† {born}–{died} (aged {age})',
          { born: c.born, died: c.died, age: c.died - c.born }) :
        FB.T('† born {year}', { year: c.born });
      return '<div class="charcard">' + FB.faceTag(c, 72, 82) +
        '<div><div class="ccname">' + esc(FB.fullName(c)) + house + '</div>' +
        '<div class="ccmeta">' + (epithetText(s, c) ? esc(epithetText(s, c)) + ' · ' : '') +
        esc(FB.T(c.sex === 'f' ? 'Woman' : 'Man')) +
        (c.station !== undefined && c.station !== null ? ' · ' + esc(FB.characterStationName(s, c)) : '') +
        ' · ' + esc(cultureName(s, c.culture)) + ' · ' + rel.icon + ' ' +
        esc(religionName(s, c.religion)) + '</div>' +
        homeLineHtml(s, c) +
        royalLineHtml(s, c) +
        papalOfficeHtml(s, c) +
        '<div class="ccmeta">' + (relationText(s, c) ? esc(relationText(s, c)) + ' · ' : '') + life + '</div>' +
        '<div class="ccskills">' + esc(sk) + '</div>' +
        '<div>' + (tr || '<span class="cmeta">' + esc(FB.T('No notable traits.')) + '</span>') + '</div>' +
        (itc ? '<div>' + itc + '</div>' : '') + '</div></div>';
    }
    const standing = FB.standingOf(s, { kind:'character', id:c.id });
    // fertility as the conception roll sees it: the character's own hidden
    // roll times trait leanings (lustful, comely, strong up; chaste, sickly
    // down) times the slow slide of age (FB.ageFert) — 100% is the human
    // norm in one's prime; women past 45 cannot conceive
    let fert = '';
    const cage = FB.ageOf(c, s.date.year);
    if (cage >= 16) {
      fert = ' · ' + ((c.sex === 'f' && cage > 45) ? FB.T('🌱 past childbearing')
        : FB.T('🌱 fertility {percent}%', {
          percent: Math.round((c.fertility || 1) * FB.traitAgg(c).fert *
            FB.ageFert(c.sex, cage) * 100)
        }));
    }
    const relationship = relationText(s, c);
    const standingSummary = relationship
      ? FB.T('{relation} · {marital} · Standing {standing}', {
        relation: relationship,
        marital: maritalText(s, c),
        standing: standingText(standing)
      })
      : FB.T('{marital} · Standing {standing}', {
        marital: maritalText(s, c),
        standing: standingText(standing)
      });
    const displayName = options.namePrefix
      ? FB.T('{title} {name}', {
        title:options.namePrefix, name:FB.fullName(c)
      })
      : FB.fullName(c);
    const portrait = options.mapHome
      ? '<button type="button" class="character-card-portrait-button" ' +
        'data-character-home="' + esc(c.id) + '" aria-label="' +
        esc(FB.T('Center map on {name}’s home county', {
          name:FB.fullName(c)
        })) + '" title="' + esc(FB.T('Center map on {name}’s home county', {
          name:FB.fullName(c)
        })) + '">' + FB.faceTag(c, 72, 82) + '</button>'
      : FB.faceTag(c, 72, 82);
    const skillsGuide = options.skillsGuide
      ? '<button type="button" class="character-skills-guide" ' +
        'aria-label="' + esc(FB.T('What do these skills affect?')) +
        '" title="' + esc(FB.T('What do these skills affect?')) +
        '"><span aria-hidden="true">i</span></button>'
      : '';
    return '<div class="charcard' + (options.cardClass
      ? ' ' + esc(options.cardClass) : '') + '"' +
      (clickable ? ' data-cid="' + c.id + '" title="' +
      esc(FB.T('Open their sheet and your dealings with them')) + '"' : '') + '>' +
      (options.renameFamily && FB.canRenameFamilyCharacter(s, c.id)
        ? '<div class="character-portrait-tools">' + portrait +
          '<button type="button" class="character-rename" aria-label="' + esc(FB.T('Change name')) +
          '" title="' + esc(FB.T('Change name')) + '"><span aria-hidden="true">&#x270e;</span></button></div>'
        : portrait) +
      '<div><div class="ccname">' + esc(displayName) + house + '</div>' +
      (options.realmMusterHtml ? '<div class="ccmeta realm-ruler-muster">' +
        options.realmMusterHtml + '</div>' : '') +
      (options.realmTreasuryHtml ? '<div class="ccmeta realm-ruler-treasury">' +
        options.realmTreasuryHtml + '</div>' : '') +
      '<div class="ccmeta">' + (epithetText(s, c) ? esc(epithetText(s, c)) + ' · ' : '') +
      esc(FB.T('{sex} of {age}', {
        sex: FB.T(c.sex === 'f' ? 'Woman' : 'Man'),
        age: FB.ageOf(c, s.date.year)
      })) +
      (personalTitle ? ' · <span data-personal-rank>' + esc(personalTitle) + '</span>' :
        playerRole ? ' · <span data-leader-role="' + esc(playerRole.kind) + '">' +
        esc(FB.mobile.roleText(playerRole)) + '</span>' :
        c.station !== undefined && c.station !== null ? ' · ' + esc(FB.characterStationName(s, c)) : '') +
      ' · ' + esc(cultureName(s, c.culture)) + ' · ' + rel.icon + ' ' +
      esc(religionName(s, c.religion)) + '</div>' +
      (personalTitle && playerRole ? '<div class="ccmeta" data-leader-role="' + esc(playerRole.kind) + '">' +
        esc(FB.mobile.roleText(playerRole)) + '</div>' : '') +
      homeLineHtml(s, c) +
      royalLineHtml(s, c) +
      papalOfficeHtml(s, c) +
      '<div class="ccmeta">' + (c.id === s.player.charId ? esc(FB.T('This is you')) :
        '<span class="' + standingClass(standing) + '">' +
        esc(standingSummary) + '</span>') +
        esc(fert) + '</div>' +
      '<div class="ccskills' + (skillsGuide ? ' ccskills-guide' : '') + '">' +
        '<span>' + esc(sk) + '</span>' + skillsGuide + '</div>' +
      '<div>' + (tr || '<span class="cmeta">' + esc(FB.T('No notable traits.')) + '</span>') + '</div>' +
      (itc ? '<div>' + itc + '</div>' : '') + '</div></div>';
  };

  function renderFamily() {
    const s = FB.state, me = s.chars[s.player.charId];
    const kin = FB.kinOf(s);
    let h = '<button class="btn small" id="btn-ftree" style="width:100%" ' +
      'title="' + esc(FB.T('See the whole family drawn as a tree')) + '">' +
      esc(FB.T('🌳 See the family tree')) + '</button>';
    const freedomHistory = FB.familyFreedomView
      ? FB.familyFreedomView(s) : null;
    if (freedomHistory) {
      h += '<section class="family-landmarks" data-family-freedom>' +
        panelh('Family landmarks') +
        '<p class="adesc" data-family-freedom-first>' +
          esc(freedomHistory.first.text) + '</p>' +
        (freedomHistory.firstLawful
          ? '<p class="adesc" data-family-freedom-lawful>' +
            esc(freedomHistory.firstLawful.text) + '</p>' : '') +
        '</section>';
    }
    h += '<section class="family-landmarks">' + (freedomHistory ? '' : panelh('Family landmarks')) +
      '<button type="button" class="btn" id="btn-family-landmarks">' +
      esc(FB.T('Explore the played family')) + '</button></section>';
    const sps = FB.spousesOf(s, me);
    h += panelh(sps.length > 1 ? 'Wives' : 'Spouse');
    if (sps.length) {
      for (const sp of sps) {
        h += charRow(s, sp,
          FB.T('Age {age}', { age:FB.ageOf(sp, s.date.year) }), false, 'spouse');
      }
      if (s.player.flags.noChildren) {
        h += '<div class="hint" style="margin:2px 0 0">' + esc(FB.T(
          '🛑 No more children — open your spouse’s sheet to change this.')) + '</div>';
      }
    } else h += '<div class="cmeta" style="font-size:var(--ui-label-size)">Unwed. A dynasty needs heirs — seek a match.</div>';
    const su = s.player.courtingId ? s.chars[s.player.courtingId] : null;
    if (su) {
      h += panelh('Courting') + UI.charCardHtml(s, su, true);
      h += '<div class="hint" style="margin:2px 0 0">Tap them to court, propose, or break it off.</div>';
    }
    h += panelh('Children');
    /* Use the same reconciled relationship projection as the tree and
       succession. Some older or interrupted records retain the child's
       fatherId/motherId while missing this parent's childrenIds backlink. */
    const kids = kin.children.map(function (entry) { return entry.c; })
      .filter(function (c) { return c && !c.dead; });
    if (kids.length) {
      for (const k of kids) {
        h += charRow(s, k, childKinMeta(s, k), false, 'child');
      }
      h += '<div class="hint" style="margin:2px 0 0">Tap a child to set their education focus and schooling.</div>';
    } else h += '<div class="cmeta" style="font-size:var(--ui-label-size)">No living children. Without an heir, your story ends with you.</div>';
    if ((!FB.game.uiPrefs || !FB.game.uiPrefs.hideBeginnerHints) &&
        FB.tutorialLife && FB.tutorialLife(s) &&
        s.player.flags.tut_track_first_steps &&
        !s.player.flags.tut_family_established &&
        !sps.length && !kids.length) {
      h += '<div class="hint">' + esc(FB.T(
        '🌱 Courtship and marriage live in the Deeds tab, under Life & Family — a spouse is the first deed of a dynasty.')) + '</div>';
    }
    // the wider family tree — dead kin are shown with †
    function kinSection(title, entries) {
      if (!entries.length) return;
      h += '<div class="panelh">' + esc(FB.T(title)) + '</div>';
      for (const e of entries) {
        h += charRow(s, e.c, FB.T(e.rel) +
          (e.c.dead ? ' · †' : ' · ' + FB.T('age {age}', {
            age: FB.ageOf(e.c, s.date.year)
          })));
      }
    }
    kinSection('Grandchildren', kin.grandchildren);
    kinSection('Stepchildren', kin.stepchildren);
    kinSection('Parents', kin.parents);
    kinSection('Grandparents', kin.grandparents);
    /* Siblings carry an explicit scope line: a resident unwed sibling can be
       put to work; every other sibling stays independent, and the line says
       why. Visibility is not control. */
    if (kin.siblings.length) {
      h += '<div class="panelh">' + esc(FB.T('Siblings')) + '</div>';
      for (const e of kin.siblings) {
        let meta = FB.T(e.rel) + (e.c.dead ? ' · †' : ' · ' +
          FB.T('age {age}', { age: FB.ageOf(e.c, s.date.year) }));
        if (!e.c.dead && FB.manageableKinBlocker) {
          const residentFamily = FB.isInheritedHouseholdMember(s, e.c.id);
          const blocker = FB.manageableKinBlocker(s, e.c.id);
          meta += ' · ' + (residentFamily
            ? FB.T('Lives with the household — family dependent')
            : blocker === 'married'
            ? FB.T('Married — runs their own household')
            : blocker === 'reigning'
              ? FB.T('Rules a realm of their own')
              : blocker === 'landed'
                ? FB.T('Holds their own station — independent')
                : blocker === 'vowed'
                  ? FB.T('Vowed to the faith — independent')
                  : blocker === 'away'
                    ? FB.T('Lives away from the household')
                    : FB.T('Lives with the household — can be put to work'));
        }
        h += charRow(s, e.c, meta);
      }
    }
    kinSection('Nieces & nephews', kin.niecesNephews);
    kinSection('Uncles & aunts', kin.unclesAunts);
    kinSection('Cousins', kin.cousins);
    const box = $('tab-family');
    const replaced = replacePanelMarkup('kin', box, h);
    kinRenderedState = s;
    kinRenderedFamilyRevision = FB.familyRevision ? FB.familyRevision() : 0;
    if (!replaced) {
      FB.paintFaces(box, s);
      return;
    }
    FB.localizeTree(box);
    FB.paintFaces(box, s);
    $('btn-ftree').addEventListener('click', function () {
      UI.showFamilyTree();
    });
    $('btn-family-landmarks').onclick = function () { UI.showLifeHistoryCollection(0, false, null, true); };
  }

  /* The next rank step of the household, now or later, that followers can open
     under the present ruler, or null, also for a player whose role hides the
     household climb. */
  function followersStep(s) {
    const me = s.chars[s.player.charId];
    if (!FB.risePaths.climbShown(s)) return null;
    for (let rank = s.player.tier; rank < FB.risePaths.rankCount - 1; rank++) {
      const at = Object.assign({}, s, { player:Object.assign({}, s.player, { tier:rank }) });
      const step = FB.risePaths.routes(at);
      const needs = (step ? step.routes : []).filter(function (row) {
        const need = row.def.requires || {};
        return row.open && need.followers && (!need.sex || need.sex === me.sex);
      }).map(function (row) { return row.def.requires; });
      if (needs.length) return { from:rank, to:rank + 1,
        count:Math.min.apply(null, needs.map(function (need) { return need.followers.count; })),
        heir:needs.every(function (need) { return need.laterGeneration; }) };
    }
    return null;
  }

  /* Why this household has Deeds and focuses for followers: whose custom it
     is and what followers do for the rank it holds. Read from its rise path,
     so every path, also one from a mod, gets its own wording. */
  UI.followersContext = function (s) {
    const terms = FB.riseFollowers.terms(s), me = s.chars[s.player.charId];
    if (!terms) return '';
    if (terms.king) return FB.T('Your court keeps its own warriors. Up to {count} of them fight in your host.', { count:terms.war });
    const selector = FBDATA.risePaths[FB.risePaths.idFor(s, me)].selector, rank = s.player.tier;
    const who = { culture:cultureName(s, me.culture), religion:religionName(s, me.religion) };
    const lines = [selector.cultures && selector.faiths
      ? FB.T('By {culture} custom, a free household of your faith ({religion}) may keep sworn followers.', who)
      : selector.cultures ? FB.T('By {culture} custom, a free household may keep sworn followers.', who)
        : FB.T('Your household may keep sworn followers.')];
    const step = followersStep(s);
    if (step) {
      lines.push(FB.T('They can help your family rise from {from} to {to}. A way that relies on them needs at least {count} followers.', {
        from:FB.titleWordFor(s, step.from), to:FB.titleWordFor(s, step.to), count:step.count }));
      if (step.heir) lines.push(FB.T('Only an heir of a later generation can take that step.'));
    }
    const keeps = FB.risePaths.heirRule(s) === 'followers' && !FB.directSettlements(s).length;
    if (keeps) {
      const held = FB.risePaths.heldRank(s);
      lines.push(FB.T('Your heir stays {rank} only if at least {count} followers stay.', {
        rank:FB.titleWordFor(s, held), count:terms.stay && terms.stay[held] || FBDATA.balance.followerStay }));
    }
    if (!step && !keeps && terms.war) lines.push(FB.T('Up to {count} of them go to war with your household.', { count:terms.war }));
    return lines.join(' ');
  };
  /* The same for the details of a Deed or focus that asks about followers. It
     stays beside the reason when the action is not available. */
  function followersContextHtml(s, action) {
    const text = action.visibility && action.visibility.followers ? UI.followersContext(s) : '';
    return text ? '<p class="hint" data-followers-context>' + esc(text) + '</p>' : '';
  }

  /* Shown only to a household whose rise path keeps followers, or to a king
     who keeps a warband. */
  function followersSummary(s) {
    const F = FB.riseFollowers, terms = F.terms(s), B = FBDATA.balance;
    if (!terms) return '';
    const now = F.tally(s);
    if (terms.king) {
      return kv('Warriors at your court', esc(FB.T('{used} of {capacity}', { used:now.count, capacity:terms.cap }))) +
        (now.count ? kv('Loyalty of your warriors', esc(FB.T('{loyalty} of 100', { loyalty:now.loyalty }))) : '');
    }
    let h = kv('Sworn followers', esc(FB.T('{used} of {capacity}', { used:now.count, capacity:terms.cap })));
    if (!now.count) {
      return h + '<div class="hint">' + esc(FB.T(
        'Free people may choose to serve you. Feasts, guests, victories and raids bring them.')) + '</div>';
    }
    h += kv('Loyalty of your followers', esc(FB.T('{loyalty} of 100', { loyalty:now.loyalty }))) +
      kv('Followers’ food and lodging each season', esc(FB.money(F.seasonCost(s)))) +
      kv('Followers who go to war with you', esc(String(F.warMen(s))));
    return h + '<div class="hint">' + esc(FB.T(
      'Loyalty changes by {change} each season while they are fed, and by {unpaid} if they are not. Your leadership counts for {lead} of that. Below {limit} loyalty, some leave each season.', {
        change:signedNumber(F.seasonChange(s, true)), unpaid:signedNumber(F.seasonChange(s, false)),
        lead:signedNumber(F.leading(s)), limit:B.followerLeave
      })) + ' ' + esc(FB.T(
      'A lost battle costs {defeat} loyalty. If you change religion, it costs {conversion}. If your ruler’s court changes religion, it moves by {court}.', {
        defeat:B.followerDefeat, conversion:B.followerConversion, court:B.followerCourt
      })) + '</div>';
  }

  function networkLevyLabel(s, entry) {
    if (entry.kind === 'popular_support') {
      const county = FB.world.byId[entry.pid];
      return FB.T('Popular support — {county}', { county:county ? county.name : entry.pid });
    }
    if (entry.kind === 'historical_ambition') {
      const county = FB.world.byId[entry.pid];
      return FB.T('Historical ambition — {county}', { county:county ? county.name : entry.pid });
    }
    if (entry.kind === 'county') {
      const pr = FB.world.byId[entry.pid];
      return FB.T('County levy — {county}', { county:pr ? pr.name : entry.pid });
    }
    if (entry.kind === 'building') {
      const def = FBDATA.buildings[entry.buildingId];
      const name = entry.profileId ? dt(s,'buildingProfile',entry.profileId,FBDATA.buildingProfiles[entry.profileId],'name') :
        def ? dt(s, 'building', entry.buildingId, def, 'name') : entry.buildingId;
      return entry.count > 1 ? FB.T('{building} ×{count}', {
        building:name, count:entry.count
      }) : name;
    }
    if (entry.kind === 'enterprise') return FB.T('Expanded family enterprises');
    if (entry.kind === 'household_standard') return FB.T('Household guard establishment');
    if (entry.kind === 'modifier') {
      const def = FBDATA.modifiers && FBDATA.modifiers[entry.modifierId];
      const pr = FB.world.byId[entry.pid];
      return FB.T('{modifier} — {county}', {
        modifier:def ? dt(s, 'modifier', entry.modifierId, def, 'name') : entry.modifierId,
        county:pr ? pr.name : entry.pid
      });
    }
    if (entry.kind === 'technology_flat' || entry.kind === 'technology_rate') {
      return FB.T('National military technology');
    }
    if (entry.kind === 'council_rate') return FB.T('Royal Constable');
    if (entry.kind === 'trait_rate') {
      const trait = FBDATA.traits[entry.traitId];
      const name = trait
        ? dt(s, 'trait', entry.traitId, trait, 'name') : entry.traitId;
      return FB.T('{trait} — direct levy', { trait:name });
    }
    if (entry.kind === 'martial_rate') return FB.T('Ruler’s Martial');
    if (entry.kind === 'domain_penalty') return FB.T('County capacity penalty');
    if (entry.kind === 'settlement_penalty') return FB.T('Settlement capacity penalty');
    if (entry.kind === 'settlement_service') return FB.T('Settlement service owed');
    if (entry.kind === 'settlement_contribution') return FB.T('Baronial military service');
    if (entry.kind === 'fort_garrison') return FB.T('Fort garrisons retained');
    if (entry.kind === 'papal_policy') return FB.T('Investiture and Papal standing');
    if (entry.kind === 'vassal') {
      const r = s.realms[entry.rid];
      return entry.favored
        ? FB.T('{realm} — exceptional levy', { realm:r ? r.name : entry.rid })
        : FB.T('{realm} — {term:vassal} levy', { realm:r ? r.name : entry.rid });
    }
    if (entry.kind === 'barony_retinue') return FB.T('Standing barony household');
    if (entry.kind === 'castellany_retinue') return FB.T('Castellan’s household guard');
    if (entry.kind === 'episcopal_household') return FB.T('Episcopal household');
    if (entry.kind === 'abbey_household') return FB.T('Abbey household');
    if (entry.kind === 'local-ordinance') {
      const motion = FBDATA.localCouncilMotions[entry.positionId];
      return motion
        ? dt(s, 'localCouncilMotion', entry.positionId, motion, 'name')
        : FB.T('Local ordinance');
    }
    if (entry.kind === 'followers') return FB.T('Sworn followers');
    if (entry.kind === 'position') return positionName(s, entry.positionId);
    if (entry.kind === 'retainer') {
      const c = entry.charId && s.chars[entry.charId];
      return FB.T('{position} — {name}', {
        position:positionName(s, entry.positionId),
        name:c ? c.name : FB.T('household servant')
      });
    }
    if (entry.kind === 'unit_class') {
      const unitDef = FBDATA.unitClasses && FBDATA.unitClasses[entry.unitClassId];
      return unitDef
        ? dt(s, 'unitClass', entry.unitClassId, unitDef, 'name')
        : FB.T('Special companies');
    }
    if (entry.kind === 'unit_class_conversion') {
      const conversionDef =
        FBDATA.unitClasses && FBDATA.unitClasses[entry.unitClassId];
      return FB.T('Mustered as {unitclass}', {
        unitclass:conversionDef
          ? dt(s, 'unitClass', entry.unitClassId, conversionDef, 'name')
          : entry.unitClassId
      });
    }
    return FB.T('Muster count adjustment');
  }

  function networkUnitName(s, unit) {
    const def = FBDATA.unitClasses && FBDATA.unitClasses[unit];
    /* a class the table no longer defines (a removed mod) shows its id */
    return def ? dt(s, 'unitClass', unit, def, 'name') : unit;
  }

  function networkStatePresentation(record, detailsKey, fallbackLabel) {
    const label = record.stateLabel || fallbackLabel;
    const detailsId = 'network-state-' + String(detailsKey || record.identity ||
      'row').replace(/[^a-zA-Z0-9_-]/g, '-');
    const context = record.stateDetails || networkContextDetailsHtml(
      record.detailMeta || record.meta || []);
    return {
      cardClass:' settcard network-state-details',
      face:'',
      details:'<span class="settcard-actions network-state-actions">' +
        '<button type="button" class="btn small settcard-info" ' +
        'aria-expanded="false" aria-controls="' + esc(detailsId) +
        '" title="' + esc(FB.T('Details')) + '" aria-label="' +
        esc(FB.T('Details')) + '">?</button></span>' +
        '<div class="settcard-details hidden" id="' + esc(detailsId) + '">' +
        '<b>' + esc(label) + '</b>' + context + '</div>'
    };
  }

  function networkContextDetailsHtml(lines) {
    let html = '<div class="network-state-context">';
    for (const line of lines || []) {
      if (line) html += '<div>' + esc(line) + '</div>';
    }
    return html + '</div>';
  }

  function networkContextSectionHtml(title, lines, itemClass) {
    let html = '<div class="network-state-context-section"><div ' +
      'class="network-state-context-heading">' + esc(title) + '</div>';
    for (const line of lines || []) {
      if (!line) continue;
      html += '<div' + (itemClass ? ' class="' + esc(itemClass) + '"' : '') +
        '>' + esc(line) + '</div>';
    }
    return html + '</div>';
  }

  function networkCharacterStateDetails(s, record) {
    const c = record.character;
    const lines = [FB.T('Age {age}', { age:FB.ageOf(c, s.date.year) })];
    const home = c.homeProvinceId && FB.world.byId[c.homeProvinceId];
    if (home) {
      lines.push(FB.T('Home: {province}', { province:home.name }));
    }
    for (const item of record.detailMeta || record.meta || []) {
      lines.push(item);
    }
    lines.push(FB.T('Standing {standing}', {
      standing:standingText(FB.standingOf(s, {
        kind:'character', id:c.id
      }))
    }));
    if (c.id !== s.player.charId && SH.characterStandingContext) {
      lines.push(SH.characterStandingContext(s, c));
    }
    return networkContextDetailsHtml(lines);
  }

  function networkActionHtml(detailsKey, buttonAttrs, labelHtml, detailsHtml,
    options) {
    const opts = options || {};
    const detailsId = 'network-action-' + String(detailsKey || 'action')
      .replace(/[^a-zA-Z0-9_-]/g, '-');
    return '<div class="network-action-entry settcard' +
      (opts.wrapperClass || '') + '"' + (opts.wrapperAttrs || '') + '>' +
      '<button type="button" class="actionbtn network-main-action" ' +
      (buttonAttrs || '') + ' aria-describedby="' + esc(detailsId) + '">' +
      labelHtml + '</button><span class="settcard-actions">' +
      '<button type="button" class="btn small settcard-info" ' +
      'aria-expanded="false" aria-controls="' + esc(detailsId) +
      '" title="' + esc(FB.T('Details')) + '" aria-label="' +
      esc(FB.T('Details')) + '">?</button></span>' +
      '<div class="settcard-details network-action-details hidden" id="' +
      esc(detailsId) + '">' + detailsHtml + '</div></div>';
  }

  function networkReadablePersonRow(s, sectionId, record) {
    const c = record.character;
    const attrs = largeListRowAttrs({
      attention:record.attention,
      states:['people', record.state || 'routine'],
      identity:c.id
    });
    const standing = FB.standingOf(s, { kind:'character', id:c.id });
    const state = networkStatePresentation(record,
      sectionId + '-person-' + c.id,
      record.attention ? FB.T('Needs attention') : FB.T('Routine'));
    return '<div class="large-list-entry network-list-entry' +
      state.cardClass + '"' + attrs + '>' +
      '<button type="button" class="charrow large-list-target-button" data-cid="' +
      esc(c.id) + '" data-list-focus-key="' + esc(sectionId + '-person-' + c.id) +
      '" title="' + esc(FB.T('Open the authoritative character sheet')) + '">' +
      FB.faceTag(c, 44, 50) +
      '<span class="large-list-row-copy"><span class="cname">' +
      esc(FB.fullName(c)) + '</span><span class="cmeta">' +
      esc(record.meta.join(' · ')) + '</span></span>' +
      '<span class="cop ' + standingClass(standing) + '">' +
      esc(standingValue(standing)) + '</span>' +
      state.face + '</button>' +
      (record.actionHtml || '') + state.details + '</div>';
  }

  function networkReadableRealmRow(s, record) {
    const r = s.realms[record.rid];
    const attrs = largeListRowAttrs({
      attention:record.attention,
      states:['realms', record.state || 'routine'],
      identity:record.rid
    });
    const state = networkStatePresentation(record,
      'realm-' + record.rid,
      record.attention ? FB.T('Needs attention') : FB.T('Routine'));
    return '<div class="large-list-entry network-list-entry' +
      state.cardClass + '"' + attrs + '>' +
      '<button type="button" class="actionbtn large-list-target-button" data-liege="' +
      esc(record.rid) + '" data-list-focus-key="realm-target-' +
      esc(record.rid) + '" title="' +
      esc(FB.T('Open this ruler’s character sheet')) + '">' +
      '<span class="large-list-row-copy"><span class="large-list-row-title">' +
      esc(r ? r.name : record.rid) + '</span><span class="adesc">' +
      esc(record.meta.join(' · ')) + '</span></span>' +
      state.face + '</button>' +
      (record.actionHtml || '') + state.details + '</div>';
  }

  function networkReadableStaticRow(record) {
    const attrs = largeListRowAttrs({
      attention:record.attention,
      states:[record.kind || 'other', record.state || 'routine'],
      identity:record.identity
    });
    const state = networkStatePresentation(record,
      'static-' + record.identity,
      record.attention ? FB.T('Needs attention') : FB.T('Context'));
    return '<div class="large-list-entry network-list-entry ' +
      'large-list-static-row' + state.cardClass + '"' + attrs +
      ' tabindex="0"' +
      '><div class="large-list-row-copy">' +
      '<span class="large-list-row-title">' + esc(record.title) + '</span>' +
      (record.meta && record.meta.length
        ? '<span class="cmeta">' + esc(record.meta.join(' · ')) + '</span>'
        : '') + '</div>' +
      state.face + state.details + '</div>';
  }

  function sortReadableRows(rows) {
    rows.sort(function (a, b) {
      return (a.attention ? 0 : 1) - (b.attention ? 0 : 1) ||
        (a.priority || 0) - (b.priority || 0) ||
        (a.index || 0) - (b.index || 0) ||
        String(a.identity || '').localeCompare(String(b.identity || ''));
    });
    return rows;
  }

  /* Connections names the person immediately above the protagonist, not
     merely their realm. Unlanded households answer first to their generated
     local lord; starts without that role fall back to the ruler of the home
     county's direct holder. Landed households use their explicit feudal
     parent, while sovereigns correctly have no direct-liege connection. */
  function networkDirectLiege(s) {
    const p = s && s.player;
    if (!p) return null;
    const localLordId = s.roles && s.roles.lord;
    const localLord = localLordId && s.chars && s.chars[localLordId];
    if (!FB.station.isLanded(p, s) && localLord && !localLord.dead) return localLord;
    let rid = p.liege || null;
    if (!rid && !FB.station.isLanded(p, s)) {
      rid = s.holder && s.holder[p.provinceId] ||
        s.owner && s.owner[p.provinceId] || null;
    }
    if (!rid || rid === 'player' || !FB.realmRulerCharacterSnapshot) {
      return null;
    }
    return FB.realmRulerCharacterSnapshot(s, rid);
  }

  function renderNetwork() {
    const s = FB.state;
    const box = $('tab-network');
    if (activeNetworkState !== s) {
      activeNetworkState = s;
      activeNetworkSection = FB.isTouch ? null : NETWORK_SECTIONS[0];
    }
    const me = s.chars[s.player.charId];
    const family = FB.householdMembers(s);
    const retainers = FB.retainerRecords(s);
    const capacity = FB.retainerCapacity(s);
    const businesses = FB.enterpriseList(s);
    const workAssignments = {};
    for (const enterprise of businesses) {
      const def = FBDATA.enterprises[enterprise.type];
      for (const workerId of FB.enterpriseWorkerIds(enterprise)) {
        if (!workAssignments[workerId]) {
          workAssignments[workerId] = [];
        }
        workAssignments[workerId].push(def
          ? dt(s, 'enterprise', enterprise.type, def, 'name')
          : enterprise.type);
      }
    }

    const householdById = {};
    let householdOrder = 0;
    function householdRecord(c) {
      if (!c || c.dead) return null;
      if (!householdById[c.id]) {
        householdById[c.id] = {
          character:c, family:false, familyOffice:null, retainer:null,
          index:householdOrder++
        };
      }
      return householdById[c.id];
    }
    for (const c of family) householdRecord(c).family = true;
    /* Manageable siblings may serve without joining the wage/upkeep family
       set. Merge their valid offices by character, just like paid retainers. */
    for (const office of FB.familyOfficeRecords(s)) {
      const record = householdRecord(s.chars[office.charId]);
      if (record) {
        record.family = true;
        record.familyOffice = office;
      }
    }
    for (const retainer of retainers) {
      const c = s.chars[retainer.charId];
      const record = householdRecord(c);
      if (record) record.retainer = retainer;
    }
    const householdRows = [];
    const workActivity = householdWorkActivity(s);
    for (const labor of FB.enterpriseLaborRecords(s)) {
      householdRecord(s.chars[labor.charId]);
    }
    for (const cid in householdById) {
      const source = householdById[cid];
      const c = source.character;
      const career = FB.careerOf(s, c);
      const def = career && FBDATA.careers[career.profession];
      const meta = [];
      if (source.family) {
        meta.push(c.id === me.id ? FB.T('You — Household head') :
          (relationText(s, c) || FB.T('Resident family')));
      }
      const office = source.retainer || source.familyOffice;
      if (office) {
        meta.push(positionName(s, office.office));
        meta.push(source.retainer ? FB.T('{money:pay}/season', {
          pay:source.retainer.pay || 0
        }) : FB.T('Unpaid family duty'));
        const officeEffect = positionEffectText(office.office);
        if (officeEffect) meta.push(officeEffect);
      }
      meta.push(FB.careerTitle(s, c) +
        (def && def.guild && career.guildRank !== 'none'
          ? ' · ' + FB.guildTitle(career) : ''));
      if (workAssignments[c.id] && workAssignments[c.id].length) {
        meta.push(FB.T('Staffs {work}', {
          work:workAssignments[c.id].join(', ')
        }));
      }
      if (workActivity[c.id]) meta.push(workActivity[c.id].meta.join(' · '));
      const unpaid = source.retainer && source.retainer.unpaid;
      if (unpaid) {
        meta.push(FB.T('Pay missed this season'));
      }
      const model = {
        character:c,
        meta:meta,
        attention:!!unpaid,
        state:unpaid ? 'warning' : 'routine',
        stateLabel:unpaid ? FB.T('Pay warning') : FB.T('Established'),
        priority:source.retainer ? 1 : 0,
        index:source.index,
        identity:c.id
      };
      model.stateDetails = networkCharacterStateDetails(s, model);
      model.html = networkReadablePersonRow(s, 'household', model);
      householdRows.push(model);
    }
    if (capacity > retainers.length) {
      const vacancyCount = capacity - retainers.length;
      const vacancy = {
        attention:true,
        state:'vacancy',
        stateLabel:FB.T('Vacancy'),
        priority:-1,
        index:0,
        identity:'retainer-vacancy',
        html:''
      };
      const vacancyAttrs = largeListRowAttrs({
          attention:true,
          states:['people', 'vacancy'],
          identity:'retainer-vacancy'
        });
      vacancy.html = networkActionHtml('hire-retainer',
        'id="network-hire" data-network-action ' +
        'data-list-focus-key="household-retainer-vacancy"',
        esc(FB.T('Hire a retainer…')),
        '<b>' + esc(FB.T('Vacancy')) + '</b><br>' +
        esc(FB.T(
          '{count} household service slots are open. Service is paid each season.', {
          count:vacancyCount
        })), {
          wrapperClass:' network-list-entry network-list-action-row',
          wrapperAttrs:vacancyAttrs
        });
      householdRows.push(vacancy);
    }
    sortReadableRows(householdRows);
    const householdCost = FB.householdUpkeepParts(s);
    const standardSummary = householdStandardsSummary(s);
    let householdSummary = '<div class="network-household-summary">' +
      kv('Resident family', esc(String(family.length))) +
      kv('Paid retainers', esc(FB.T('{used} of {capacity}', {
        used:retainers.length, capacity:capacity
      }))) +
      kv('Paid enterprise workers', esc(String(FB.enterpriseLaborRecords
        ? FB.enterpriseLaborRecords(s).length : 0))) +
      kv('Family establishment each season',
        esc(FB.money(householdCost.total))) +
      kv('Maintained standards each season',
        esc(FB.money(FB.householdStandardsUpkeep(s)))) +
      '<div class="kv network-household-standards"><span>' +
      esc(FB.T('Active household standards')) + '</span><b>' +
      esc(standardSummary || FB.T('None')) + '</b></div>';
    if (retainers.length) {
      householdSummary += kv('Retainer contracts each season',
        esc(FB.money(FB.retainerSeasonCost(s))));
    }
    if (FB.enterpriseLaborSeasonCost && FB.enterpriseLaborSeasonCost(s)) {
      householdSummary += kv('Enterprise wages each season',
        esc(FB.money(FB.enterpriseLaborSeasonCost(s))));
    }
    householdSummary += followersSummary(s);
    householdSummary += '</div>' + networkActionHtml('household-plan',
      'id="network-household-plan" data-network-action',
      '📋 ' + esc(FB.T('Household Plan…')),
      esc(FB.T(
        'Review education, work, assignments, matches, and equipment for every managed person.')));
    if (FB.kingsWarband.terms(s, 'player')) {
      householdSummary += networkActionHtml('kings-men', 'id="network-warband" data-network-action', '🛡 ' + esc(FB.T('Your warband…')),
        esc(FB.T('Feast your warriors, reward them and see what they think of you.')));
    }
    if (!FB.station.isLanded(s.player, s) && FB.deeds.fits(s, 'household_service')) {
      const service = FB.householdServiceRecord(s);
      householdSummary += networkActionHtml('service-household',
        'id="network-service" data-network-action', esc(FB.T('Service household…')),
        esc(service && service.status !== 'ended' ? FB.householdServiceName(s, service.roleId) :
          FB.T('Seek paid work and earn an appointment in your lord’s household.')));
    }
    if (!capacity) {
      householdSummary += '<div class="hint">' + esc(FB.risePaths.names(s)
        ? FB.T('A bound household cannot yet maintain paid servants.')
        : FB.T('A {term:serf} household cannot yet maintain paid servants.')) + '</div>';
    } else if (capacity === retainers.length) {
      householdSummary += '<div class="hint">' + esc(FB.T(
        'The household is at its retainer capacity.')) + '</div>';
    }

    const connectionById = {};
    let connectionOrder = 0;
    function addConnection(c, label, priority, attention, attentionLabel) {
      if (!c || c.dead) return;
      let record = connectionById[c.id];
      if (!record) {
        record = connectionById[c.id] = {
          character:c, labels:[], priority:priority,
          attention:false, state:'routine', stateLabel:FB.T('Known tie'),
          index:connectionOrder++, identity:c.id
        };
      }
      if (record.labels.indexOf(label) < 0) record.labels.push(label);
      record.priority = Math.min(record.priority, priority);
      if (attention) {
        record.attention = true;
        record.state = 'commitment';
        record.stateLabel = attentionLabel || FB.T('Active commitment');
      }
    }
    const attentionTarget = FB.socialAttentionTarget(s);
    const directLiege = networkDirectLiege(s);
    addConnection(directLiege, FB.T('Direct {term:liege}'), -1, false);
    const friend = FB.getRole(s, 'friend', false);
    addConnection(friend, FB.T('Your friend'), 0,
      attentionTarget && friend && attentionTarget.id === friend.id);
    const cultivated = FB.friendConnections(s).slice().sort(function (a, b) {
      return String(a.id).localeCompare(String(b.id));
    });
    for (const c of cultivated) {
      const contact = s.player.friendContacts && s.player.friendContacts[c.id];
      addConnection(c, contact && contact.cultivated === false
        ? FB.T('Known contact') : FB.T('Cultivated connection'), 1,
        attentionTarget && attentionTarget.id === c.id);
    }
    const connectionRoles = [
      { id:'rival', label:roleName('rival'), priority:2,
        attention:true, attentionLabel:FB.T('Warning') },
      { id:'suitor', label:roleName('suitor'), priority:3,
        attention:true, attentionLabel:FB.T('Opportunity') },
      { id:'priest', label:roleName('priest'), priority:4 },
      { id:'steward', label:roleName('steward'), priority:5 },
      { id:'notable', label:FB.T('Neighbor'), priority:6 },
      { id:'lord', label:roleName('lord'), priority:7 }
    ];
    for (const role of connectionRoles) {
      const c = FB.getRole(s, role.id, false);
      addConnection(c, role.label, role.priority, !!role.attention,
        role.attentionLabel);
    }
    if (attentionTarget) {
      addConnection(attentionTarget, FB.T('Personal attention'), 1, true,
        s.player.courtingId === attentionTarget.id
          ? FB.T('Courtship') : FB.T('Active commitment'));
    }
    const connectionRows = [];
    for (const cid in connectionById) {
      const record = connectionById[cid];
      record.meta = record.labels.slice();
      record.detailMeta = record.labels.slice();
      record.meta.push(FB.T('Standing {standing}', {
        standing:standingValue(FB.standingOf(s, {
          kind:'character', id:record.character.id
        }))
      }));
      record.stateDetails = networkCharacterStateDetails(s, record);
      record.html = networkReadablePersonRow(s, 'connections', record);
      connectionRows.push(record);
    }
    sortReadableRows(connectionRows);
    let connectionsSummary = '<div class="progressnote">' +
      esc(socialAttentionSummary(s)) + '</div>';
    if (!friend) {
      connectionsSummary += '<div class="hint">' + esc(FB.T(
        'No friend yet. Cultivate a contact, then name them from their sheet.')) +
        '</div>';
    }

    const localRows = [];
    const localLocationId = FB.localFolkCurrentLocationId
      ? FB.localFolkCurrentLocationId(s) : null;
    const localProvince = localLocationId && FB.world.byId[localLocationId];
    const localPeople = FB.localFolkCurrent ? FB.localFolkCurrent(s) : [];
    for (let localIndex = 0; localIndex < localPeople.length; localIndex++) {
      const c = localPeople[localIndex];
      const local = FB.localFolkRecord(s, c.id);
      if (!local) continue;
      const settlements = FB.settlementsOf(s, local.provinceId);
      const settlement = settlements[local.settlement];
      const age = FB.ageOf(c, s.date.year);
      const adult = age >= 16;
      const known = FB.localFolkKnown(s, c.id);
      const activity = adult
        ? FB.localFolkActivityStatus(s, c.id, 'commons') : null;
      const statusLabel = !adult ? FB.T('Household child')
        : !known ? FB.T('Unmet')
          : activity && activity.remaining
            ? FB.T('Available in {days} days', { days:activity.remaining })
            : FB.T('Available');
      const role = local.role === 'child' ? FB.T('Child')
        : local.role === 'sibling' ? FB.T('Household sibling')
          : FB.T('Adult resident');
      const meta = [
        settlement ? settlement.name : local.provinceId,
        role,
        adult ? FB.careerTitle(s, c) : FB.T('age {age}', { age:age })
      ];
      const record = {
        character:c,
        meta:meta,
        attention:false,
        state:!adult ? 'routine' : !known ? 'new' :
          activity && activity.remaining ? 'commitment' : 'opportunity',
        stateLabel:statusLabel,
        priority:local.settlement,
        index:(local.household.generation || 0) * 10 +
          (adult ? 0 : 5) + localIndex,
        identity:c.id
      };
      record.stateDetails = networkCharacterStateDetails(s, record);
      record.html = networkReadablePersonRow(s, 'local-folk', record);
      localRows.push(record);
    }
    sortReadableRows(localRows);
    const localSummary = '<div class="progressnote">' + esc(localProvince
      ? FB.T('People living around {province}. Meet an adult through a local activity, then cultivate the relationship from their sheet.', {
        province:localProvince.name
      })
      : FB.T('You are on the road. Reach home or a destination to meet its local people.')) +
      '</div>';

    function monopolyTierName(tier) {
      if (FB.station.isCount(tier, s)) return FB.T('Count');
      if (FB.station.isDuke(tier, s)) return FB.T('{Term:duke}');
      if (FB.station.isKing(tier, s)) return FB.T('{Term:king}');
      if (FB.station.isEmperor(tier, s)) return FB.T('{Term:emperor}');
      return FB.T('{Term:baron}');
    }
    function monopolyProfessionName(record) {
      const def = record && FBDATA.careers[record.profession];
      return def ? dt(s, 'career', record.profession, def, 'name') :
        FB.T('Unknown profession');
    }
    const tradeRows = [];
    let tradeIndex = 0;
    function monopolyRow(direction, monopoly) {
      const active = !!monopoly;
      const issuerParam = active
        ? monopoly.grantorName || monopoly.grantorRulerName : '';
      const issuer = issuerParam && issuerParam.$realmName
        ? FB.renderRealmNameSnapshot(issuerParam.$realmName) : issuerParam;
      const title = direction === 'incoming'
        ? FB.T('Incoming monopoly') : FB.T('Outgoing monopoly');
      const meta = active ? [
        monopolyProfessionName(monopoly),
        FB.T('Issuer: {issuer}', { issuer:issuer }),
        direction === 'incoming'
          ? FB.T('Recipient: your household')
          : (monopoly.advocateName
            ? FB.T('Recipient: local {profession} guild, represented by {advocate}', {
              profession:monopolyProfessionName(monopoly),
              advocate:monopoly.advocateName
            })
            : FB.T('Recipient: local {profession} guild', {
              profession:monopolyProfessionName(monopoly)
            })),
        FB.T('{tier} terms', { tier:monopolyTierName(monopoly.tier) }),
        FB.T('+{enterprise}% matching enterprise profit', {
          enterprise:Math.round(monopoly.enterpriseBonus * 100)
        }),
        direction === 'incoming'
          ? FB.T('Issuer tax +{tax}%', {
            tax:Math.round(monopoly.taxBonus * 100)
          })
          : FB.T('Your tax +{tax}%', {
            tax:Math.round(monopoly.taxBonus * 100)
          }),
        FB.T('{days} days remain', {
          days:FB.guildMonopolyRemainingDays(s, monopoly)
        })
      ] : [FB.T('None')];
      if (active && monopoly.goodId && FBDATA.marketGoods[monopoly.goodId]) {
        const good = FBDATA.marketGoods[monopoly.goodId];
        meta.push(FB.T('{good} · {mode}', {
          good:(good.icon || '') + ' ' +
            dt(s, 'marketGood', monopoly.goodId, good, 'name'),
          mode:monopoly.mode === 'corridor' ? FB.T('one corridor') :
            monopoly.mode === 'craft' ? FB.T('local craft output') :
            FB.T('local exchange')
        }));
        if (monopoly.mode === 'corridor') {
          const destination = FB.world.byId[monopoly.destinationId];
          meta.push(FB.T('Corridor to {destination}', {
            destination:destination ? destination.name : monopoly.destinationId
          }));
        }
      }
      if (active && monopoly.scope === 'province') {
        const province = FB.world.byId[monopoly.scopeId];
        meta.push(FB.T('Local to {province}', {
          province:province ? province.name : monopoly.scopeId
        }));
      } else if (active && direction === 'incoming') {
        meta.push(FB.T('Bound to the direct {term:liege} relationship with {grantor}', {
          grantor:issuer
        }));
      } else if (active) {
        meta.push(FB.T('Valid while the dynasty retains landed authority.'));
      }
      if (active && monopoly.lawId) {
        const law = s.industryLaws.laws.filter(function (r) { return r.id === monopoly.lawId; })[0];
        if (law) {
          const d = law.terms;
          meta.splice(0,meta.length,
            dt(s,'localCouncilMotion',d.motionId,FBDATA.localCouncilMotions[d.motionId],'name'),
            FB.T('County: {county}',{county:FB.world.byId[d.provinceId].name}),
            FB.T('Guild consideration paid: {money:amount}',{amount:law.grant.amount}),
            FB.T('{days} days remain',{days:Math.max(0,law.endTurn - s.turn)}),
            FB.industryLaws.lifecycle(s,law) === 'suspended' ? FB.T('Suspended; original term retained') : FB.T('Enforceable operating terms'),
            FB.T('The original ruling realm can revoke without a refund.'));
        }
      }
      const record = {
        attention:active,
        state:active ? 'commitment' : 'routine',
        stateLabel:active ? FB.T('Active commitment') : FB.T('Open slot'),
        priority:active ? 0 : 4,
        index:tradeIndex++,
        identity:'monopoly-' + direction,
        kind:'other',
        title:title,
        meta:meta
      };
      record.html = networkReadableStaticRow(record);
      tradeRows.push(record);
    }
    const monopolySlots = s.player.guildMonopolies || {};
    const incomingMonopoly = FB.guildMonopolyActive(s, 'incoming') || monopolySlots.incoming && monopolySlots.incoming.lawId && monopolySlots.incoming;
    const outgoingMonopoly = FB.guildMonopolyActive(s, 'outgoing') || monopolySlots.outgoing && monopolySlots.outgoing.lawId && monopolySlots.outgoing;
    monopolyRow('incoming', incomingMonopoly);
    monopolyRow('outgoing', outgoingMonopoly);
    const financeCommitment = financeCommitmentText(s);
    if (financeCommitment) {
      const record = {
        attention:true,
        state:'commitment',
        stateLabel:FB.T('Active commitment'),
        priority:0,
        index:tradeIndex++,
        identity:'financial-contracts',
        kind:'other',
        title:FB.T('Financial contracts'),
        meta:[financeCommitment]
      };
      record.html = networkReadableStaticRow(record);
      tradeRows.push(record);
    }

    let guildCount = 0;
    for (const c of FB.householdWorkers(s)) {
      const career = FB.careerOf(s, c);
      const def = career && FBDATA.careers[career.profession];
      if (!def || !def.guild || career.guildRank === 'none') continue;
      guildCount++;
      const favor = FB.guildFavor(s, c);
      const mult = FB.guildIncomeMultiplier(career);
      const step = FB.guildAdvance(s, c);
      const rankOrder = {
        none:0, member:1, master:2, officer:3, guildmaster:4
      };
      const unlocked = [];
      for (const eid in FBDATA.enterprises) {
        const enterpriseDef = FBDATA.enterprises[eid];
        if (!FB.professionDoesWork(career.profession, enterpriseDef.profession)) continue;
        if (enterpriseDef.guildRank &&
            (rankOrder[career.guildRank] || 0) <
            (rankOrder[enterpriseDef.guildRank] === undefined
              ? 99 : rankOrder[enterpriseDef.guildRank])) continue;
        unlocked.push(FB.enterpriseTypeName(s, eid));
      }
      const requirements = [];
      if (step) {
        requirements.push(FB.T('{money:cost}', { cost:step.cost }));
        if (step.need) {
          requirements.push(FB.T('Stewardship {value}', {
            value:step.need
          }));
        }
        if (step.learning) {
          requirements.push(FB.T('Lettered'));
          requirements.push(FB.T('Learning {value}', {
            value:step.learning
          }));
        }
        if (step.prestige) {
          requirements.push(FB.T('{prestige} prestige', {
            prestige:step.prestige
          }));
        }
      }
      const meta = [
        FB.careerTitle(s, c),
        FB.guildTitle(career),
        FB.T('Guild standing {standing}', {
          standing:Math.round(career.guildStanding || 0)
        }),
        FB.T('+{gain} each active vocational year · maximum {maximum}', {
          gain:FBDATA.balance.guildStandingYearlyGain !== undefined
            ? FBDATA.balance.guildStandingYearlyGain : 5,
          maximum:FBDATA.balance.guildStandingMax !== undefined
            ? FBDATA.balance.guildStandingMax : 100
        }),
        FB.T('+{percent}% enterprise profit', {
          percent:Math.round((mult - 1) * 100)
        })
      ];
      if (step) {
        meta.push(FB.T('Next rank: {rank} — requires {requirements}.', {
          rank:FB.guildTitle({ guildRank:step.to }),
          requirements:requirements.join(', ')
        }));
      } else {
        meta.push(FB.T('Highest guild rank'));
      }
      if (unlocked.length) {
        meta.push(FB.T('Available enterprises: {enterprises}.', {
          enterprises:unlocked.join(', ')
        }));
      }
      if (c.id === me.id && FB.professionHasRole(career.profession, 'craft')) {
        meta.push(FB.T(
          'Personal work perk: guild membership adds {money:amount} to each season at the bench.',
          { amount:1 }));
      }
      const favorDetails = !favor ? FB.T('No guild favor is available.')
          : !favor.cooldownReady ? FB.T('Only one guild favor may be called each year.')
          : favor.standing < favor.cost ? FB.T(
            'Requires {standing} standing; currently {current}. Active guild work restores {gain} each New Year, up to {maximum}.', {
              standing:favor.cost,
              current:Math.round(favor.standing),
              gain:FBDATA.balance.guildStandingYearlyGain !== undefined
                ? FBDATA.balance.guildStandingYearlyGain : 5,
              maximum:FBDATA.balance.guildStandingMax !== undefined
                ? FBDATA.balance.guildStandingMax : 100
            }) : FB.T(
              'Spend {standing} standing for commissions worth {money:amount}; one favor may be called each year. (spends the day)', {
                standing:favor.cost, amount:favor.amount
              });
      const actionHtml = networkActionHtml('guild-favor-' + c.id,
        'data-guild-favor="' + esc(c.id) + '"' +
        (!favor || !favor.ready ? ' disabled' : '') +
        ' data-list-focus-key="guild-favor-' + esc(c.id) + '"',
        esc(FB.T('Call in guild commissions')), esc(favorDetails), {
          wrapperClass:' network-inline-action'
        });
      const record = {
        character:c,
        meta:meta,
        actionHtml:actionHtml,
        attention:!!(favor && favor.ready),
        state:favor && favor.ready ? 'opportunity' : 'routine',
        stateLabel:favor && favor.ready ? FB.T('Opportunity') : FB.T('Guild tie'),
        priority:1,
        index:tradeIndex++,
        identity:c.id
      };
      record.html = networkReadablePersonRow(s, 'trade', record);
      tradeRows.push(record);
    }
    for (const id of FB.playerPositionIds(s)) {
      const def = FBDATA.positions[id];
      const record = {
        attention:false,
        state:'routine',
        stateLabel:FB.T('Office'),
        priority:2,
        index:tradeIndex++,
        identity:'position-' + id,
        kind:'other',
        title:def.icon + ' ' + positionName(s, id),
        meta:[positionEffectText(id), positionDesc(s, id)]
      };
      record.html = networkReadableStaticRow(record);
      tradeRows.push(record);
    }
    if (businesses.length) {
      let businessGold = 0;
      for (const enterprise of businesses) {
        businessGold += FB.enterpriseYield(s, enterprise);
      }
      const record = {
        attention:false,
        state:'routine',
        stateLabel:FB.T('Owned'),
        priority:3,
        index:tradeIndex++,
        identity:'family-enterprises',
        kind:'other',
        title:FB.T('Family enterprises'),
        meta:[FB.T('{count} owned', { count:businesses.length }),
          FB.T('About {money:gold}/season', {
            gold:Math.round(businessGold * 10) / 10
          })]
      };
      record.html = networkReadableStaticRow(record);
      tradeRows.push(record);
    }
    sortReadableRows(tradeRows);
    let tradeSummary =
      networkActionHtml('market',
        'id="network-market" data-network-action',
        '⚖ ' + esc(FB.T('Market…')),
        esc(FB.T(
          'Inspect local prices, stocks, historical endowments, ventures, and charters.')));
    if (FB.deeds.fits(s, 'livelihoods')) {
      tradeSummary += networkActionHtml('work',
        'id="network-work" data-network-action',
        '🧰 ' + esc(FB.T('Work & Enterprises…')),
        esc(FB.T(
          'Open the authoritative career, office, enterprise, and staffing controls.')));
    }
    if (FB.financeUiRelevant(s)) {
      tradeSummary += networkActionHtml('finance',
        'id="network-finance" data-network-action',
        '📜 ' + esc(FB.T('Finance…')),
        esc(FB.T(
          'Review loans, trade partnerships, dispatched ventures, and coinage.')));
    }
    if (FB.privilegeSummary) {
      const privilegeCount = FB.privilegeSummary(s).length;
      const demandSummary = FB.collectiveDemandSummary
        ? FB.collectiveDemandSummary(s) : { opposition:[] };
      tradeSummary += networkActionHtml('privileges',
        'id="network-privileges" data-network-action',
        '📜 ' + esc(FB.T('Privileges & charters…')),
        esc(FB.T(
          '{count} active legal contracts · {opposition} organized constituencies. Review holders, scope, exact effects, terms, and revocation.', {
            count:privilegeCount,
            opposition:demandSummary.opposition.length
          })));
    }
    if (incomingMonopoly || outgoingMonopoly) {
      tradeSummary += '<div class="hint">' + esc(FB.T(
        'Financial-only charters cannot be renewed, revoked, or replaced before they end. Their matching enterprise bonuses add together, capped at +50%. Enforceable guild terms use the linked law and its revocation policy.')) +
        '</div>';
      if (incomingMonopoly && incomingMonopoly.lawId || outgoingMonopoly && outgoingMonopoly.lawId)
        tradeSummary += networkActionHtml('guild-law-review','id="network-guild-law-review" data-network-action',esc(FB.T('Review enforceable guild terms')),
          esc(FB.T('Original consideration, operating rights, exemptions and revocation')));
    }
    if (!guildCount) {
      tradeSummary += '<div class="hint">' + esc(FB.T(
        'No household guild members.')) + '</div>';
    }
    if (FB.tradeInvestmentStakes) {
      const stakes = FB.tradeInvestmentStakes(s);
      for (const stake of stakes) {
        tradeSummary += kv('Available trade-partnership stake',
          esc(FB.money(stake)));
      }
    }

    const composition = FB.playerCompositionBreakdown(s);
    const governance = FB.governanceSummary
      ? FB.governanceSummary(s) : null;
    const politics = governance && governance.politics;
    const politicalRows = [];
    let politicalSummary = '';
    if (politics) {
      politicalSummary =
        kv('Court influence', esc(String(politics.totalInfluence))) +
        kv('Strict majority', esc(String(politics.majority))) +
        (politics.motion
          ? '<div class="progressnote">' +
            esc(SH.politicalMotionName(politics.motion.motionId) + ' · ' +
              SH.politicalTotalsText(politics.motion)) + '</div>'
          : '<div class="hint">' + esc(politics.forecasts
            ? FB.T('No motion is pending; current allegiances and ordinary Estates forecasts are shown below.')
            : FB.T('No motion is pending; current allegiances and influence are shown below.')) +
            '</div>') + networkActionHtml('politics',
          'id="network-politics" data-network-action',
          '🏛 ' + esc(FB.T('Open political blocs')),
          esc(FB.T(
            'Review leaders, member houses, interests, influence, and any pending vote forecast.')));
      const displayedBlocs = politics.motion
        ? politics.motion.blocs : politics.blocs;
      for (let i = 0; i < displayedBlocs.length; i++) {
        const bloc = displayedBlocs[i];
        const def = FBDATA.politicalBlocs[bloc.archetypeId] || {};
        const meta = [
          FB.T('{influence} influence', {
            influence:bloc.influence
          }),
          FB.T('{count} member houses', {
            count:bloc.members.length
          })
        ];
        if (politics.motion) {
          meta.push(SH.politicalPostureText(bloc.posture));
          if (bloc.posture === 'undecided') {
            meta.push(FB.T('{chance}% natural support', {
              chance:Math.round(bloc.naturalSupportChance * 100)
            }));
          }
        } else if (politics.forecasts) {
          let shown = 0;
          const policies = FB.policyList ? FB.policyList(s) : [];
          for (const entry of policies) {
            if (shown >= 2) break;
            const forecast = politics.forecasts[entry.id];
            const status = FB.parliamentMotionStatus
              ? FB.parliamentMotionStatus(s, entry.id) : null;
            if (!forecast || !status || !status.ready) continue;
            const compact = SH.politicalCompactForecast(
              SH.politicalForecastBloc(forecast, bloc.id), entry.id);
            if (compact) {
              meta.push(compact);
              shown++;
            }
          }
        }
        const attention = !!(politics.motion &&
          bloc.posture === 'undecided');
        const overviewLines = [];
        if (def.desc) {
          overviewLines.push(dt(s, 'politicalBloc', bloc.archetypeId,
            def, 'desc'));
        }
        let leader = null;
        for (const house of politics.houses || []) {
          if (house.id === bloc.leaderHouseId) {
            leader = house;
            break;
          }
        }
        if (leader) {
          overviewLines.push(FB.T('Leader: {leader}', {
            leader:leader.name
          }));
        }
        overviewLines.push(meta.join(' · '));
        let politicalDetails = networkContextSectionHtml(
          FB.T('Overview'), overviewLines);
        if (bloc.members && bloc.members.length) {
          const memberPreview = bloc.members.slice(0, 4).map(function (house) {
            return house.name;
          }).join(', ');
          politicalDetails += networkContextSectionHtml(FB.T('Members'), [
            bloc.members.length > 4
              ? FB.T('{members} (+{count} more)', {
                members:memberPreview,
                count:bloc.members.length - 4
              })
              : memberPreview
          ]);
        }
        if (bloc.interests && bloc.interests.length &&
            SH.politicalInterestReason) {
          const interestLimit = 3;
          const rankedInterests = bloc.interests.map(function (item, index) {
            return { item:item, index:index };
          }).sort(function (a, b) {
            return Math.abs(Number(b.item.value) || 0) -
              Math.abs(Number(a.item.value) || 0) || a.index - b.index;
          });
          const interestLines = rankedInterests.slice(0, interestLimit).map(
            function (item) {
              return SH.politicalInterestReason(s, politics, item.item);
            });
          politicalDetails += networkContextSectionHtml(
            FB.T('Key interests'), interestLines,
            'network-state-interest-preview');
          if (bloc.interests.length > interestLimit) {
            politicalDetails += '<div class="network-state-context-more">' +
              esc(FB.T(
                '+{count} more interests. Open Governance for the full breakdown.', {
                  count:bloc.interests.length - interestLimit
                })) + '</div>';
          }
        }
        const attrs = largeListRowAttrs({
          attention:attention,
          states:['realms', attention ? 'opportunity' : 'routine'],
          identity:'political-' + bloc.id
        });
        const row = {
          attention:attention,
          state:attention ? 'opportunity' : 'routine',
          stateLabel:politics.motion
            ? SH.politicalPostureText(bloc.posture) : FB.T('Established'),
          stateDetails:'<div class="network-state-context">' +
            politicalDetails + '</div>',
          priority:i,
          index:i,
          identity:'political-' + bloc.id,
          kind:'realms'
        };
        const blocState = networkStatePresentation(row,
          'political-' + bloc.id, FB.T('Established'));
        row.html = '<div class="large-list-entry network-list-entry' +
          blocState.cardClass + '"' +
          attrs + '><button type="button" class="actionbtn ' +
          'large-list-target-button" data-network-political-bloc="' +
          esc(bloc.id) + '" data-list-focus-key="political-' +
          esc(bloc.id) + '"><span class="large-list-row-copy">' +
          '<span class="large-list-row-title">' + (def.icon || '') + ' ' +
          esc(SH.politicalBlocName(s, politics, bloc)) + '</span>' +
          '<span class="adesc">' + esc(meta.join(' · ')) +
          '</span></span>' + blocState.face + '</button>' +
          blocState.details + '</div>';
        politicalRows.push(row);
      }
    }
    const realmSpecialRows = [];
    let realmSummary = '';
    const localCouncil = FB.localCouncilValidate &&
      FB.localCouncilValidate(s, true);
    if (localCouncil) {
      const councilProvince = FB.world.byId[localCouncil.provinceId];
      const ordinance = FB.localCouncilOrdinance(s);
      const ordinanceDef = ordinance &&
        FBDATA.localCouncilMotions[ordinance.id];
      const nextDays = Math.max(0,
        (Number(localCouncil.nextMotionTurn) || 0) - s.turn);
      realmSummary += kv('Town council locality', esc(councilProvince
        ? councilProvince.name : localCouncil.provinceId)) +
        kv('Active ordinance', esc(ordinanceDef
          ? dt(s, 'localCouncilMotion', ordinance.id, ordinanceDef, 'name')
          : FB.T('None'))) +
        (ordinance ? kv('Ordinance expiry', esc(FB.T('{days} days remain', {
          days:Math.max(0, ordinance.endTurn - s.turn)
        }))) : '') +
        kv('Next council session', esc(nextDays
          ? FB.T('{days} days remain', { days:nextDays })
          : FB.T('Available now')));
      const councilRecord = {
        attention:nextDays === 0,
        state:nextDays === 0 ? 'opportunity' : 'commitment',
        stateLabel:nextDays === 0 ? FB.T('Opportunity') : FB.T('Active commitment'),
        priority:0,
        index:0,
        identity:'local-town-council',
        kind:'other',
        title:FB.T('Town Council of {province}', {
          province:councilProvince ? councilProvince.name : localCouncil.provinceId
        }),
        meta:[ordinanceDef
          ? FB.T('{ordinance} · {days} days remain', {
            ordinance:dt(s, 'localCouncilMotion', ordinance.id,
              ordinanceDef, 'name'),
            days:Math.max(0, ordinance.endTurn - s.turn)
          })
          : FB.T('No ordinance is active')]
      };
      councilRecord.html = networkReadableStaticRow(councilRecord);
      realmSpecialRows.push(councilRecord);
    }
    if (governance) {
      realmSummary += networkActionHtml('governance',
        'id="network-governance" data-network-action',
        '🏛 ' + esc(FB.T('Governance…')),
        esc(FB.T(
          'Open the authoritative view of your political position, domain, obligations, {term:vassal.other}, institution, and realm actions.')));
    }
    if (FB.councilActive && FB.councilActive(s)) {
      const council = s.council;
      let officers = 0, vacancies = 0;
      if (council && council.seats) {
        for (const seat of FB.councilSeats(s)) {
          const rid = council.seats[seat.id];
          const realm = rid && s.realms[rid];
          if (realm && realm.alive && realm.liege === 'player' &&
              FB.standingOf(s, { kind:'realm', id:rid }) > -50) {
            officers++;
          } else {
            vacancies++;
          }
        }
      } else {
        vacancies = FB.councilSeats(s).length;
      }
      realmSummary += networkActionHtml('council',
        'id="network-council" data-network-action',
        '🏛 ' + esc(FB.T('Royal Council')),
        esc(council
          ? FB.T(
            '{count} officers · {vacancies} vacancies or inactive seats · {term:crown_authority} {authority}/100 · open the Council to manage the great offices.', {
              count:officers, vacancies:vacancies,
              authority:Math.round(council.authority)
            })
          : FB.T(
            'The great offices have not formed yet. Open the Council to establish them.')));
      if (vacancies) {
        const vacancyRecord = {
          attention:true,
          state:'vacancy',
          stateLabel:FB.T('Vacancy'),
          priority:0,
          index:0,
          identity:'council-vacancies',
          kind:'other',
          title:FB.T('Royal Council vacancies'),
          meta:[FB.T('{count} seats are vacant or inactive', {
            count:vacancies
          })]
        };
        vacancyRecord.html = networkReadableStaticRow(vacancyRecord);
        realmSpecialRows.push(vacancyRecord);
      }
    }
    if (FB.parliamentActive && FB.parliamentActive(s)) {
      realmSummary += networkActionHtml('estates',
        'id="network-estates" data-network-action',
        '📜 ' + esc(FB.T('The Estates…')),
        esc(FB.T(
          'Open the authoritative assembly view for aid, scutage, and current terms.')));
    }
    const realmById = {};
    let realmOrder = 0;
    function realmRecord(rid, priority) {
      const r = rid && s.realms[rid];
      if (!r || !r.alive) return null;
      if (!realmById[rid]) {
        realmById[rid] = {
          rid:rid, meta:[], actionHtml:'', attention:false,
          state:'routine', stateLabel:FB.T('Realm tie'),
          priority:priority, index:realmOrder++, identity:rid
        };
      }
      realmById[rid].priority = Math.min(realmById[rid].priority, priority);
      return realmById[rid];
    }
    function addRealmMeta(record, text) {
      if (record && text && record.meta.indexOf(text) < 0) {
        record.meta.push(text);
      }
    }
    if (!governance && s.player.liege && s.realms[s.player.liege]) {
      const liegeRecord = realmRecord(s.player.liege, 0);
      addRealmMeta(liegeRecord, FB.T('Direct {term:liege}'));
      addRealmMeta(liegeRecord, FB.T('Standing {standing}', {
        standing:standingValue(FB.standingOf(s, {
          kind:'realm', id:s.player.liege
        }))
      }));
      realmSummary += kv('Land grants received this life',
        esc(String(s.player.liegeGrants || 0)));
    }
    if (!governance) {
      for (const rid of FB.playerVassals(s)) {
        const record = realmRecord(rid, 1);
        let levy = 0;
        for (const entry of composition.entries) {
          if (entry.kind === 'vassal' && entry.rid === rid) levy += entry.amount;
        }
        addRealmMeta(record, FB.T('Direct {term:vassal}'));
        addRealmMeta(record, FB.T('Standing {standing}', {
          standing:standingValue(FB.standingOf(s, {
            kind:'realm', id:rid
          }))
        }));
        addRealmMeta(record, FB.T('Levy {men}', { men:Math.round(levy) }));
        const activeFavor = FB.vassalLevyFavor(s, rid);
        const readyFavor = FB.canCallVassalLevyFavor(s, rid);
        if (readyFavor) {
          record.attention = true;
          record.state = 'opportunity';
          record.stateLabel = FB.T('Opportunity');
        } else if (activeFavor) {
          record.attention = true;
          record.state = 'commitment';
          record.stateLabel = FB.T('Active commitment');
        }
        const favorDetails = activeFavor
            ? FB.T('The exceptional levy is already promised.')
            : FB.standingOf(s, { kind:'realm', id:rid }) < 40
              ? FB.T('Requires 40 Standing; currently {standing}.', {
                standing:standingValue(FB.standingOf(s, {
                  kind:'realm', id:rid
                }))
              })
              : FB.T(
                'For one year this {term:vassal} sends an extra {percent}% of its levy; lowers Standing by 15. (spends the day)', {
                  percent:Math.round(
                    (FBDATA.balance.vassalLevyFavorRate || 0.05) * 100)
                });
        record.actionHtml = networkActionHtml('vassal-favor-' + rid,
          'data-vassal-favor="' + esc(rid) + '"' +
          (!readyFavor ? ' disabled' : '') +
          ' data-list-focus-key="vassal-favor-' + esc(rid) + '"',
          esc(FB.T('Ask for an exceptional levy')), esc(favorDetails), {
            wrapperClass:' network-inline-action'
          });
      }
    }

    const realmContacts = {};
    const policies = s.player.foreignPolicy || {};
    const pacts = s.pacts || {};
    for (const rid in policies) realmContacts[rid] = 1;
    for (const rid in pacts) if (pacts[rid] > s.turn) realmContacts[rid] = 1;
    for (const alliance of (s.alliances || [])) {
      if (alliance.a === 'player') realmContacts[alliance.b] = 1;
      if (alliance.b === 'player') realmContacts[alliance.a] = 1;
    }
    if (s.player.war && s.player.war.enemy) {
      realmContacts[s.player.war.enemy] = 1;
    }
    const realmContactIds = Object.keys(realmContacts).sort();
    for (const rid of realmContactIds) {
      const record = realmRecord(rid, 2);
      if (!record) continue;
      addRealmMeta(record, foreignPolicyStanceText(s, rid));
      addRealmMeta(record, foreignPolicyStatusText(s, rid));
      addRealmMeta(record, FB.T('Standing {standing}', {
        standing:standingText(FB.standingOf(s, {
          kind:'realm', id:rid
        }))
      }));
      record.attention = true;
      record.state = s.player.war && s.player.war.enemy === rid
        ? 'warning' : 'commitment';
      record.stateLabel = record.state === 'warning'
        ? FB.T('Warning') : FB.T('Active commitment');
    }

    const realmRows = [];
    for (const rid in realmById) {
      const record = realmById[rid];
      record.html = networkReadableRealmRow(s, record);
      realmRows.push(record);
    }
    for (const record of realmSpecialRows) realmRows.push(record);
    let levyIndex = 0;
    for (const entry of composition.entries) {
      const displayed = Math.round(entry.amount * 10) / 10;
      if (!displayed) continue;
      const record = {
        attention:false,
        state:'routine',
        stateLabel:FB.T('Levy source'),
        priority:5,
        index:levyIndex++,
        identity:'levy-' + entry.kind + '-' +
          (entry.rid || entry.pid || entry.buildingId ||
            entry.modifierId || entry.positionId || levyIndex),
        kind:'other',
        title:networkLevyLabel(s, entry),
        meta:[
          networkUnitName(s, entry.unit),
          FB.signedNumber(displayed)
        ]
      };
      record.html = networkReadableStaticRow(record);
      realmRows.push(record);
    }
    sortReadableRows(realmRows);
    const summaryParts = FB.unitClassParts
      ? FB.unitClassParts(s, composition.units) : [];
    realmSummary += '<div class="progressnote">' + esc(summaryParts.length
      ? FB.T('{total} total · {composition}', {
          total:composition.total, composition:summaryParts.join(', ')
        })
      : FB.T('{total} total', { total:composition.total })) + '</div>';
    if (!realmRows.length) {
      realmSummary += '<div class="hint">' + esc(FB.T(
        'No personal host.')) +
        '</div>';
    }

    let intro = '';
    if ((!FB.game.uiPrefs || !FB.game.uiPrefs.hideBeginnerHints) &&
        FB.tutorialLife && FB.tutorialLife(s) &&
        !connectionRows.length && !tradeRows.length && !realmRows.length) {
      intro += '<div class="hint">' + esc(FB.T(
        '🌱 No ties yet.')) + '</div>';
    }
    const markup = intro + largeListSurfaceHtml('network', [
      {
        id:'household',
        hotkey:1,
        title:FB.T('Household'),
        summary:householdSummary,
        rows:householdRows,
        empty:FB.T('No household members.')
      },
      {
        id:'connections',
        hotkey:2,
        headingId:'network-connections',
        title:FB.T('Connections'),
        summary:connectionsSummary,
        rows:connectionRows,
        empty:FB.T('No named connections.')
      },
      {
        id:'trade',
        hotkey:3,
        title:FB.T('Trade & Guild'),
        summary:tradeSummary,
        rows:tradeRows,
        empty:FB.T('No trade or guild ties.')
      },
      {
        id:'politics',
        hotkey:4,
        title:FB.T('Political blocs'),
        summary:politicalSummary,
        rows:politicalRows,
        empty:FB.T('No political court.')
      },
      {
        id:'realm',
        hotkey:5,
        title:FB.T('Realm'),
        summary:networkActionHtml('pacts', 'id="network-pacts" data-network-action',
          '🤝 ' + esc(FB.T('Alliances & pacts…')),
          esc(FB.T('Review alliances, diplomatic partners, and active agreements.'))) + realmSummary,
        rows:realmRows,
        empty:FB.T('No realm ties.')
      },
      {
        id:'local-folk',
        hotkey:6,
        title:FB.T('Local folk'),
        summary:localSummary,
        rows:localRows,
        empty:localLocationId
          ? FB.T('No local households are present.')
          : FB.T('No one is nearby while you are on the road.')
      }
    ], [], { searchable:false });
    if (!replacePanelMarkup('network', box, markup)) {
      FB.paintFaces(box, s);
      refreshNetworkPanelShortcuts();
      return;
    }
    FB.localizeTree(box);
    FB.paintFaces(box, s);
    $('network-pacts').onclick = function () { UI.showEnvoys(); };
    initLargeListSurface('network', { restoreFocus:true });
    if (SH.bindCardInfoToggles) SH.bindCardInfoToggles(box);
    const sectionToggles = box.querySelectorAll('[data-list-toggle]');
    for (let i = 0; i < sectionToggles.length; i++) {
      sectionToggles[i].addEventListener('click', function () {
        setActiveNetworkSection(
          sectionToggles[i].getAttribute('data-list-toggle'));
      });
    }
    const showAllButtons = box.querySelectorAll('[data-list-show-all]');
    for (let i = 0; i < showAllButtons.length; i++) {
      showAllButtons[i].addEventListener('click', refreshNetworkPanelShortcuts);
    }
    refreshNetworkPanelShortcuts();

    const householdPlan = $('network-household-plan');
    if ($('network-service')) $('network-service').onclick = function () { UI.showHouseholdService(); };
    if ($('network-warband')) $('network-warband').onclick = function () { UI.showWarband(); };
    if (householdPlan) {
      householdPlan.addEventListener('click', UI.showHouseholdPlan);
    }
    const hire = $('network-hire');
    if (hire) hire.addEventListener('click', UI.showRetainerHire);
    const workButton = $('network-work');
    if (workButton) workButton.addEventListener('click', UI.showLivelihoods);
    const financeButton = $('network-finance');
    if (financeButton) financeButton.addEventListener('click', UI.showFinance);
    const marketButton = $('network-market');
    if (marketButton) marketButton.addEventListener('click', function () {
      UI.showMarket(s.player.provinceId, FB.map.marketGood || 'provisions');
    });
    const privilegesButton = $('network-privileges');
    if (privilegesButton) {
      privilegesButton.addEventListener('click', function () {
        UI.showPrivileges();
      });
    }
    const guildLawReview = $('network-guild-law-review');
    if (guildLawReview) guildLawReview.addEventListener('click',function () {
      UI.showGuildLawGrants(outgoingMonopoly && outgoingMonopoly.lawId ? 'outgoing' : 'incoming');
    });
    box.querySelectorAll('[data-guild-favor]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (!FB.callGuildFavor(s, button.dataset.guildFavor)) return;
        FB.game.passDay({ skipFocus:true });
      });
    });
    box.querySelectorAll('[data-vassal-favor]').forEach(function (button) {
      button.addEventListener('click', function () {
        if (!FB.callVassalLevyFavor(s, button.dataset.vassalFavor)) return;
        FB.game.passDay({ skipFocus:true });
      });
    });
    const governanceButton = $('network-governance');
    if (governanceButton) {
      governanceButton.addEventListener('click', UI.showGovernance);
    }
    const politicsButton = $('network-politics');
    if (politicsButton) {
      politicsButton.addEventListener('click', function () {
        UI.showGovernance('blocs');
      });
    }
    box.querySelectorAll('[data-network-political-bloc]').forEach(
      function (button) {
        button.addEventListener('click', function () {
          UI.showGovernance('blocs');
        });
      });
    const councilButton = $('network-council');
    if (councilButton) councilButton.addEventListener('click', UI.showCouncil);
    const estatesButton = $('network-estates');
    if (estatesButton) estatesButton.addEventListener('click', function () {
      UI.showParliament();
    });
  }

  /* ================= family tree =================
     The Kin tab names each relation; this modal draws the blood lines so it
     is plain who hangs from whom. Each couple shares a box (current spouses
     first, then dead or former partners their children point back to), and
     each brood hangs beneath its parents. One canvas grows from the nearest
     recorded common ancestor of the house founder and current player through
     every descendant generation, then adds every other recorded parental line
     and stepfamily branch. Anyone already drawn earlier shows dimmed instead
     of doubling the line. */
  SH.captureFamilyTreeView = function () {
    const gm = $('genmodal');
    const body = $('gm-body');
    if (!gm || !body || !gm.classList.contains('family-tree-modal')) return null;
    const toggles = body.querySelectorAll('[data-ft-toggle]');
    const wraps = body.querySelectorAll('.ftwrap');
    const active = document.activeElement;
    const state = {
      bodyTop:body.scrollTop,
      expanded:[], wraps:[], focusCid:null
    };
    for (let i = 0; i < toggles.length; i++) {
      state.expanded.push(toggles[i].getAttribute('aria-expanded') === 'true');
    }
    for (let i = 0; i < wraps.length; i++) {
      state.wraps.push({ left:wraps[i].scrollLeft, top:wraps[i].scrollTop });
    }
    if (active && active.classList && active.classList.contains('ftchip')) {
      state.focusCid = active.getAttribute('data-cid');
    }
    return state;
  };

  function familyTreeLegendTitle(s, c) {
    const legends = s.legends || [];
    let best = null;
    for (let i = 0; i < legends.length; i++) {
      const legend = legends[i];
      if (!legend || legend.id !== c.id || !legend.titleData ||
          !FB.station.isLanded(legend.titleData, s)) continue;
      if (!best || FB.station.above(legend.titleData, best, s)) {
        best = legend.titleData;
      }
    }
    return best;
  }

  function familyTreeRankLabel(s, c, tier) {
    const snap = FB.characterRankTitleSnapshot
      ? FB.characterRankTitleSnapshot(s, c, tier, '') : null;
    return snap && FB.renderTitleSnapshot
      ? FB.renderTitleSnapshot(snap) : FB.characterStationName(s, c);
  }

  /* The tree boxes stay navigationally small. The portrait tooltip supplies
     the social context, distinguishing a living current status from the
     highest territorial dignity this person actually held. */
  UI.familyTreeStatusHtml = function (s, c) {
    if (!s || !s.player || !c) return '';
    const isPlayer = c.id === s.player.charId;
    const realmId = !isPlayer && FB.realmIdForRulerCharacter
      ? FB.realmIdForRulerCharacter(s, c) : null;
    const realm = realmId && s.realms && s.realms[realmId];
    let status = '';
    let exactTier = null;
    if (isPlayer) exactTier = s.player.tier;
    else if (realm) exactTier = FB.realmRank.tier(realm, s, 1);
    else if (c.statusTier !== undefined && isFinite(Number(c.statusTier))) {
      exactTier = FB.clamp(Math.floor(Number(c.statusTier)), 0, 7);
    }

    /* A living former ruler no longer owns the rank word. Their current
       standing is Noble/Royalty, while the next line preserves the crown. */
    const formerLivingRuler = !c.dead && !isPlayer && !realm &&
      c.highestTitleData && exactTier !== null && FB.station.isLanded(exactTier, s);
    const livingPersonalStation = !c.dead && !isPlayer && !realm &&
      c.station !== undefined && c.station !== null &&
      (exactTier === null || !FB.station.isLanded(exactTier, s));
    if (formerLivingRuler) {
      status = FB.stationName(FB.clamp(exactTier, 0, 4));
    } else if (livingPersonalStation) {
      status = FB.characterStationName(s, c);
    } else if (exactTier !== null) {
      status = familyTreeRankLabel(s, c, exactTier);
    } else if (c.station !== undefined && c.station !== null) {
      status = FB.characterStationName(s, c);
    } else {
      status = FB.characterStationName(s, c);
    }

    let highest = c.highestTitleData || familyTreeLegendTitle(s, c);
    if (!highest && isPlayer && FB.station.isLanded(s.player, s) &&
        FB.playerStatusTitleSnapshot) {
      highest = FB.playerStatusTitleSnapshot(s);
    } else if (!highest && realm && FB.realmRulerTitleSnapshot) {
      highest = FB.realmRulerTitleSnapshot(s, realm, c);
    }
    let html = '<div class="family-tree-status-block"><div ' +
      'data-family-tree-status><span>' + esc(FB.T('Status')) + ':</span> ' +
      esc(status) + '</div>';
    if (highest && Number(highest.tier) >= 3) {
      html += '<div data-family-tree-highest-title><span>' +
        esc(FB.T('Highest title achieved')) + ':</span> ' +
        esc(FB.renderTitleSnapshot(highest)) + '</div>';
    }
    return html + '</div>';
  };

  function drawPlayedFamilyPath() {
    const tree = document.querySelector('.family-tree-primary .fttree');
    if (!tree) return;
    tree.querySelectorAll('.ftplayed-drop, .ftplayed-stem, .ftplayed-rail').forEach(function (node) {
      node.classList.remove('ftplayed-drop', 'ftplayed-stem', 'ftplayed-rail');
      node.style.removeProperty('--played-rail-start'); node.style.removeProperty('--played-rail-end');
    });
    const cards = {}, rails = new Map();
    tree.querySelectorAll('.ftchip[data-played-order]:not(.dup)').forEach(function (card) {
      if (card.getClientRects().length) cards[card.getAttribute('data-played-order')] = card;
    });
    function lineage(card) {
      const nodes = [];
      let node = card.closest('.ftnode');
      while (node && tree.contains(node)) {
        nodes.push(node);
        node = node.parentElement.closest('.ftnode');
      }
      return nodes;
    }
    function point(kids, x) {
      const range = rails.get(kids);
      if (range) { range[0] = Math.min(range[0], x); range[1] = Math.max(range[1], x); }
      else rails.set(kids, [x, x]);
    }
    function trace(nodes, common, throughParent) {
      for (let i = 0; nodes[i] !== common; i++) {
        const node = nodes[i], kids = node.parentElement, parent = nodes[i + 1];
        if (!kids.classList.contains('ftkids')) continue;
        const rect = node.getBoundingClientRect();
        node.classList.add('ftplayed-drop');
        point(kids, rect.left + rect.width / 2);
        if (parent !== common || throughParent) {
          const box = kids.getBoundingClientRect();
          point(kids, box.left + box.width / 2);
          Array.prototype.forEach.call(parent.children, function (child) {
            if (child.classList.contains('ftstem')) child.classList.add('ftplayed-stem');
          });
        }
      }
    }
    Object.keys(cards).forEach(function (order) {
      const from = cards[order], to = cards[Number(order) + 1];
      if (!to) return; // do not bridge a missing or collapsed played life
      const a = lineage(from), b = lineage(to);
      const common = a.filter(function (node) { return b.indexOf(node) >= 0; })[0];
      if (!common) return;
      const throughParent = common === a[0] || common === b[0];
      trace(a, common, throughParent); trace(b, common, throughParent);
    });
    // Tint only the used portion of each existing sibling rail, including rails
    // above unplayed siblings between the two branches. No new line is drawn.
    rails.forEach(function (range, kids) {
      Array.prototype.forEach.call(kids.children, function (node, index) {
        const rect = node.getBoundingClientRect();
        const left = rect.left + (index === 0 ? rect.width / 2 : 0);
        const right = rect.right - (index === kids.children.length - 1 ? rect.width / 2 : 0);
        const start = Math.max(left, range[0]), end = Math.min(right, range[1]);
        if (end <= start) return;
        node.classList.add('ftplayed-rail');
        node.style.setProperty('--played-rail-start', (start - left) + 'px');
        node.style.setProperty('--played-rail-end', (end - left) + 'px');
      });
    });
  }
  let playedPathFrame = null;
  function requestPlayedFamilyPath() {
    if (!document.querySelector('.family-tree-primary')) return;
    if (playedPathFrame !== null) return;
    playedPathFrame = requestAnimationFrame(function () { playedPathFrame = null; drawPlayedFamilyPath(); });
  }
  window.addEventListener('resize', requestPlayedFamilyPath);

  UI.showFamilyTree = function (restoreView) {
    if (!FB.state || UI.eventsBusy()) return;
    /* The Kin button used to pass its click event into this optional state
       slot. Only a view captured by captureFamilyTreeView is restorable. */
    const savedView = restoreView && Array.isArray(restoreView.expanded) &&
      Array.isArray(restoreView.wraps) ? restoreView : null;
    const s = FB.state, me = s.chars[s.player.charId];
    const byId = FB.kinOf(s).byId;
    const drawn = {};
    const drawnParentLinks = {};
    let branchSerial = 0;

    const heirs = FB.heirsOf ? FB.heirsOf(s) : [];
    const successor = heirs.length ? heirs[0] : null;
    const spouse = FB.spouseOf ? FB.spouseOf(s, me) : null;
    let founder = s.player.houseFounderId && s.chars[s.player.houseFounderId];
    if (!founder && s.legends && s.legends.length) {
      for (const legend of s.legends) {
        const candidate = legend && s.chars[legend.id];
        if (candidate && me.dyn && candidate.dyn === me.dyn) {
          founder = candidate;
          break;
        }
      }
    }
    if (!founder) founder = me;
    const playedSequence = [], playedOrder = Object.create(null);
    function addPlayed(id) {
      if (!id || playedOrder[id] !== undefined) return;
      playedOrder[id] = playedSequence.length; playedSequence.push(id);
    }
    addPlayed(s.player.houseFounderId);
    (s.legends || []).forEach(function (legend) { if (legend) addPlayed(legend.id); });
    addPlayed(me.id);
    const playerAncestorDepth = ancestorDistances(me);
    const extendedRelationCache = {};

    function ancestorLabel(c, depth) {
      if (c.sex === 'f') {
        if (depth === 3) return FB.T('Great-grandmother');
        return FB.T('{count}× great-grandmother', { count:depth - 2 });
      }
      if (depth === 3) return FB.T('Great-grandfather');
      return FB.T('{count}× great-grandfather', { count:depth - 2 });
    }

    function descendantLabel(c, depth) {
      if (c.sex === 'f') {
        if (depth === 3) return FB.T('Great-granddaughter');
        return FB.T('{count}× great-granddaughter', { count:depth - 2 });
      }
      if (depth === 3) return FB.T('Great-grandson');
      return FB.T('{count}× great-grandson', { count:depth - 2 });
    }

    function auntUncleLabel(c, ancestorDepth) {
      if (c.sex === 'f') {
        if (ancestorDepth === 3) return FB.T('Great-aunt');
        return FB.T('{count}× great-aunt', { count:ancestorDepth - 2 });
      }
      if (ancestorDepth === 3) return FB.T('Great-uncle');
      return FB.T('{count}× great-uncle', { count:ancestorDepth - 2 });
    }

    function nieceNephewLabel(c, descendantDepth) {
      if (c.sex === 'f') {
        if (descendantDepth === 3) return FB.T('Great-niece');
        return FB.T('{count}× great-niece', { count:descendantDepth - 2 });
      }
      if (descendantDepth === 3) return FB.T('Great-nephew');
      return FB.T('{count}× great-nephew', { count:descendantDepth - 2 });
    }

    function cousinDegreeLabel(degree) {
      if (degree === 1) return FB.T('First cousin');
      if (degree === 2) return FB.T('Second cousin');
      if (degree === 3) return FB.T('Third cousin');
      if (degree === 4) return FB.T('Fourth cousin');
      if (degree === 5) return FB.T('Fifth cousin');
      return FB.T('Cousin of degree {degree}', { degree:degree });
    }

    function cousinLabel(playerDepth, relativeDepth) {
      const cousin = cousinDegreeLabel(Math.min(playerDepth, relativeDepth) - 1);
      const removed = Math.abs(playerDepth - relativeDepth);
      if (!removed) return cousin;
      if (removed === 1) return FB.T('{cousin} once removed', { cousin:cousin });
      if (removed === 2) return FB.T('{cousin} twice removed', { cousin:cousin });
      return FB.T('{cousin} {count} times removed', {
        cousin:cousin, count:removed
      });
    }

    /* Compare each person with the player through their nearest recorded
       common ancestor. The two depths distinguish direct lines, siblings of
       ancestors or descendants, and cousin degree/removal without a limit. */
    function extendedBloodLabel(c) {
      if (Object.prototype.hasOwnProperty.call(extendedRelationCache, c.id)) {
        return extendedRelationCache[c.id];
      }
      const relativeAncestorDepth = ancestorDistances(c);
      let playerDepth = Infinity;
      let relativeDepth = Infinity;
      let bestTotal = Infinity;
      let bestSpan = Infinity;
      for (const id in playerAncestorDepth) {
        if (relativeAncestorDepth[id] === undefined) continue;
        const nextPlayerDepth = playerAncestorDepth[id];
        const nextRelativeDepth = relativeAncestorDepth[id];
        const total = nextPlayerDepth + nextRelativeDepth;
        const span = Math.max(nextPlayerDepth, nextRelativeDepth);
        if (total < bestTotal || (total === bestTotal && span < bestSpan)) {
          playerDepth = nextPlayerDepth;
          relativeDepth = nextRelativeDepth;
          bestTotal = total;
          bestSpan = span;
        }
      }
      let label = '';
      if (relativeDepth === 0 && playerDepth >= 3 && playerDepth < Infinity) {
        label = ancestorLabel(c, playerDepth);
      } else if (playerDepth === 0 && relativeDepth >= 3 && relativeDepth < Infinity) {
        label = descendantLabel(c, relativeDepth);
      } else if (relativeDepth === 1 && playerDepth >= 3 && playerDepth < Infinity) {
        label = auntUncleLabel(c, playerDepth);
      } else if (playerDepth === 1 && relativeDepth >= 3 && relativeDepth < Infinity) {
        label = nieceNephewLabel(c, relativeDepth);
      } else if (playerDepth >= 2 && relativeDepth >= 2 &&
        playerDepth < Infinity && relativeDepth < Infinity) {
        label = cousinLabel(playerDepth, relativeDepth);
      }
      extendedRelationCache[c.id] = label;
      return label;
    }

    function chip(c, rel, cls) {
      const extendedLabel = extendedBloodLabel(c);
      let label = rel ? FB.T(rel) : extendedLabel;
      if (!label && byId[c.id]) label = FB.T(byId[c.id]);
      if (rel === 'House founder' && extendedLabel) {
        label = FB.T('{role} · {relation}', {
          role:FB.T('House founder'), relation:extendedLabel
        });
      }
      const meta = c.dead ? '†' : FB.T('age {age}', { age: FB.ageOf(c, s.date.year) });
      const again = cls && cls.indexOf('dup') >= 0;
      const founderClass = c.id === founder.id ? ' founder' : '';
      const played = playedOrder[c.id] !== undefined;
      return '<button class="ftchip' + (played ? ' ftplayed' : '') + (cls || '') + founderClass +
        (c.dead ? ' dead' : '') +
        '"' + (played ? ' data-played-order="' + playedOrder[c.id] + '"' : '') +
        ' data-cid="' + c.id + '" title="' + esc(FB.fullName(c)) +
        (label ? ' — ' + esc(label) : '') + '">' + FB.faceTag(c, 50, 57) +
        '<span class="fname">' + esc(c.name) + '</span>' +
        '<span class="frel">' + esc(label ? label + ' · ' + meta : meta) + '</span>' +
        (played ? '<span class="ftplayed-label">' + esc(FB.T(c.id === me.id ? 'Playing' : 'Played')) + '</span>' : '') +
        (again ? '<span class="frel">' +
          esc(FB.T('also elsewhere in this tree')) + '</span>' : '') + '</button>';
    }

    /* everyone who parented a child with c, current spouses first — dead
       or divorced partners still belong beside their children */
    function matesOf(c) {
      const out = [], seen = {};
      seen[c.id] = 1;
      const sps = c.id === me.id ? FB.spousesOf(s, me) :
        (c.spouseId && s.chars[c.spouseId] ? [s.chars[c.spouseId]] : []);
      for (const sp of sps) {
        if (!seen[sp.id]) { seen[sp.id] = 1; out.push(sp); }
      }
      for (const k of FB.childrenOf(s, c)) {
        const oid = k.fatherId === c.id ? k.motherId : k.fatherId;
        const o = oid ? s.chars[oid] : null;
        if (o && !seen[o.id]) { seen[o.id] = 1; out.push(o); }
      }
      return out;
    }

    function unit(c) {
      if (drawn[c.id]) {
        // already on an earlier branch — point back rather than fork the line
        return '<div class="ftnode"><div class="ftcouple">' + chip(c, null, ' dup') + '</div></div>';
      }
      drawn[c.id] = 1;
      let couple = c.id === me.id ? chip(c, 'You', ' me') :
        chip(c, c.id === founder.id ? 'House founder' : null);
      const mates = matesOf(c);
      for (const sp of mates) {
        couple += chip(sp, byId[sp.id] || (sp.sex === 'f' ? 'Wife' : 'Husband'),
          drawn[sp.id] ? ' dup' : '');
        drawn[sp.id] = 1;
      }
      const kids = FB.childrenOf(s, c).sort(function (a, b) { return a.born - b.born; });
      const grow = kids.length > 0;
      let h = '<div class="ftnode"><div class="ftcouple">' + couple + '</div>';
      if (grow) {
        const branchId = 'ft-branch-' + (++branchSerial);
        h += '<button type="button" class="ftbranch-toggle" data-ft-toggle="' +
          esc(c.id) + '" aria-expanded="true" aria-controls="' + branchId +
          '"><span aria-hidden="true">−</span><span>' + esc(FB.T(
            'Collapse {name}’s branch', { name:c.name })) + '</span></button>' +
          '<div class="ftstem"></div><div class="ftkids" id="' + branchId + '">';
        for (const k of kids) {
          const links = drawnParentLinks[k.id] || (drawnParentLinks[k.id] = {});
          links[c.id] = true;
          for (const sp of mates) {
            if (k.fatherId === sp.id || k.motherId === sp.id) links[sp.id] = true;
          }
          h += unit(k);
        }
        h += '</div>';
      }
      return h + '</div>';
    }

    /* The deepest recorded ancestor, father’s line preferred. The nearby
       founder/player branch uses a bounded lookup so it stays recognizable;
       the remaining recorded parent lines join the same canvas below. */
    function topOf(c, maxUp) {
      let cur = c;
      const seen = {};
      const limit = maxUp === undefined ? Object.keys(s.chars).length : maxUp;
      for (let i = 0; i < limit; i++) {
        if (seen[cur.id]) break;
        seen[cur.id] = 1;
        const nxt = (cur.fatherId ? s.chars[cur.fatherId] : null) ||
          (cur.motherId ? s.chars[cur.motherId] : null);
        if (!nxt) break;
        cur = nxt;
      }
      return cur;
    }

    /* A house can pass to a sibling, nephew, cousin, or adopted collateral.
       When the founder is not the current head's direct ancestor, root the
       blood tree at their nearest recorded common ancestor so both branches
       remain connected without pretending the founder parented the heir. */
    function ancestorDistances(c) {
      const distance = {};
      const queue = [{ c:c, depth:0 }];
      for (let i = 0; i < queue.length; i++) {
        const row = queue[i];
        if (!row.c || distance[row.c.id] !== undefined) continue;
        distance[row.c.id] = row.depth;
        if (row.c.fatherId && s.chars[row.c.fatherId]) {
          queue.push({ c:s.chars[row.c.fatherId], depth:row.depth + 1 });
        }
        if (row.c.motherId && s.chars[row.c.motherId]) {
          queue.push({ c:s.chars[row.c.motherId], depth:row.depth + 1 });
        }
      }
      return distance;
    }

    function connectingRoot(a, b) {
      const fromA = ancestorDistances(a);
      const fromB = ancestorDistances(b);
      let best = null;
      let bestTotal = Infinity;
      let bestSpan = Infinity;
      for (const id in fromA) {
        if (fromB[id] === undefined || !s.chars[id]) continue;
        const total = fromA[id] + fromB[id];
        const span = Math.max(fromA[id], fromB[id]);
        if (total < bestTotal || (total === bestTotal && span < bestSpan)) {
          best = s.chars[id];
          bestTotal = total;
          bestSpan = span;
        }
      }
      return best || a;
    }

    let h = '<div class="family-tree-toolbar"><div class="family-tree-jumps" ' +
      'role="group" aria-label="' +
      esc(FB.T('Jump through the family tree')) + '">' +
      '<button type="button" class="btn small" data-ft-jump="' + esc(me.id) + '">' +
      esc(FB.T('You')) + '</button>' +
      '<button type="button" class="btn small" data-ft-jump="' +
      esc(successor ? successor.id : '') + '"' + (successor ? '' : ' disabled') + '>' +
      esc(FB.T('Successor')) + '</button>' +
      '<button type="button" class="btn small" data-ft-jump="' +
      esc(spouse ? spouse.id : '') + '"' + (spouse ? '' : ' disabled') + '>' +
      esc(FB.T('Spouse')) + '</button>' +
      '<button type="button" class="btn small" data-ft-jump="' + esc(founder.id) + '">' +
      esc(FB.T('House founder')) + '</button></div></div>';
    /* A downward-only renderer must begin above the founder/current-head
       connection to retain the nearby starting ancestry. Keep those two
       recorded ancestor steps after succession as well as during the
       founder's own life, or the founder's parents and sibling branches
       disappear as soon as their child takes over. */
    const connection = founder.id === me.id
      ? me : connectingRoot(founder, me);
    const root = topOf(connection, 2);
    h += '<div class="ftwrap family-tree-canvas family-tree-primary"><div class="fttree">';
    let tree = '';
    if (root.id === me.id && !FB.parentsOf(s, me).length && FB.siblingsOf(s, me).length) {
      // safety net: save.js backfills parents on load; a tree can still lack
      // them if a mod stripped the chars — show the brood under a ghost
      let brood = unit(me);
      for (const sb of FB.siblingsOf(s, me)) brood += unit(sb);
      tree += '<div class="ftnode"><div class="ftcouple"><div class="ftchip ghost">' +
        '<span class="fname">' + esc(FB.T('Unrecorded')) + '</span><span class="frel">' +
        esc(FB.T('your parents')) + '</span></div></div>' +
        '<div class="ftstem"></div><div class="ftkids">' + brood + '</div></div>';
    } else {
      tree += unit(root);
    }
    /* Corrupt mods and old migrated saves can preserve the founder record
       after severing its parent links. Keep that record and the current
       lineage in this one primary canvas rather than reviving a detached
       founder viewport. */
    if (!drawn[me.id]) {
      const currentRoot = topOf(me);
      tree += drawn[currentRoot.id] ? unit(me) : unit(currentRoot);
    }
    /* A downward renderer reaches spouses but cannot climb through them.
       Add every still-undrawn ancestor of the player and house founder, most
       distant first. Their collateral descendants then remain in this same
       canvas, while a repeated connector is a dim pointer to its first card. */
    const ancestorBranches = {};
    function collectAncestorBranches(c) {
      const distances = ancestorDistances(c);
      for (const id in distances) {
        if (distances[id] <= 0 || !s.chars[id]) continue;
        if (ancestorBranches[id] === undefined ||
            distances[id] > ancestorBranches[id]) {
          ancestorBranches[id] = distances[id];
        }
      }
    }
    collectAncestorBranches(me);
    collectAncestorBranches(founder);
    const ancestorIds = Object.keys(ancestorBranches).sort(function (a, b) {
      if (ancestorBranches[a] !== ancestorBranches[b]) {
        return ancestorBranches[b] - ancestorBranches[a];
      }
      return a < b ? -1 : (a > b ? 1 : 0);
    });
    for (const id of ancestorIds) {
      if (!drawn[id]) tree += unit(s.chars[id]);
    }
    const stepchildren = FB.stepchildrenOf ? FB.stepchildrenOf(s, me) : [];
    if (stepchildren.length) {
      const stepGroups = {};
      for (const child of stepchildren) {
        const parentIds = [child.fatherId, child.motherId].filter(function (id) {
          return !!(id && id !== me.id && s.chars[id]);
        }).sort();
        // A supplemental branch must add a child or a recorded parent link.
        // Missing parent records do not justify duplicating an existing child
        // beneath an invented earlier household.
        const links = drawnParentLinks[child.id] || {};
        if (drawn[child.id] && parentIds.every(function (id) { return links[id]; })) continue;
        const key = parentIds.join('|') || child.id;
        if (!stepGroups[key]) {
          stepGroups[key] = { parents:parentIds, children:[] };
        }
        stepGroups[key].children.push(child);
      }
      for (const key in stepGroups) {
        const group = stepGroups[key];
        let couple = '';
        for (const parentId of group.parents) {
          const parent = s.chars[parentId];
          couple += chip(parent, parent.sex === 'f'
            ? 'Biological mother' : 'Biological father',
          drawn[parent.id] ? ' dup' : '');
          drawn[parent.id] = 1;
        }
        if (!couple) {
          couple = '<div class="ftchip ghost"><span class="fname">' +
            esc(FB.T('Earlier household')) + '</span><span class="frel">' +
            esc(FB.T('biological family')) + '</span></div>';
        }
        let branch = '<div class="ftnode"><div class="ftcouple">' + couple +
          '</div><div class="ftstem"></div><div class="ftkids">';
        group.children.sort(function (a, b) { return a.born - b.born; });
        for (const child of group.children) {
          branch += '<div class="ftnode"><div class="ftcouple">' +
            chip(child, child.sex === 'f' ? 'Stepdaughter' : 'Stepson',
              drawn[child.id] ? ' dup' : '') + '</div></div>';
          drawn[child.id] = 1;
        }
        tree += branch + '</div></div>';
      }
    }
    // Retain recorded played lives even if adoption or damaged old links detached them.
    playedSequence.forEach(function (id) {
      if (s.chars[id] && !drawn[id]) tree += unit(s.chars[id]);
    });
    /* Maternal, paternal, collateral, and stepfamily roots may be separate
       genealogical components at their oldest recorded generation. They
       still belong to one displayed family tree: a single neutral root rail
       joins those components without inventing a biological parent. */
    h += '<div class="ftnode family-tree-root" data-family-tree-root ' +
      'role="group" aria-label="' + esc(FB.T('Whole family')) + '">' +
      '<div class="ftkids family-tree-branches">' + tree +
      '</div></div></div></div>';
    h += '<button class="btn" id="gm-cancel" style="margin-top:10px">' + esc(FB.T('Close')) + '</button>';
    openModal('The Family Tree', h, { modalClass:'family-tree-modal' });
    requestPlayedFamilyPath();
    $('gm-cancel').addEventListener('click', UI.closeModal);
    const treeHeading = $('gm-title').parentNode;
    const treeInfoButton = document.createElement('button');
    const treeInfoTip = document.createElement('span');
    const compactTreeInfo = FB.isTouch || FB.isSmallScreen();
    treeInfoButton.type = 'button';
    treeInfoButton.className = 'modal-guide-button family-tree-info';
    treeInfoButton.setAttribute('aria-label', FB.T('About the family tree'));
    treeInfoButton.setAttribute('aria-expanded', 'false');
    treeInfoButton.setAttribute('aria-describedby', 'family-tree-info-tooltip');
    treeInfoButton.textContent = 'i';
    treeInfoTip.id = 'family-tree-info-tooltip';
    treeInfoTip.className = 'family-tree-info-tooltip';
    treeInfoTip.setAttribute('role', 'tooltip');
    treeInfoTip.textContent = compactTreeInfo
      ? FB.T('Blood lines run downward — each brood hangs beneath its parents. † marks the dead. Tap a face to open their sheet.')
      : FB.T('Blood lines run downward — each brood hangs beneath its parents. † marks the dead. Click a face to open their sheet; hover it for details. Drag the open background to move around.');
    treeHeading.classList.add('has-modal-guide');
    treeHeading.appendChild(treeInfoButton);
    treeInfoButton.appendChild(treeInfoTip);
    let treeInfoPinned = false;
    function showTreeInfo(open) {
      treeInfoTip.classList.toggle('is-open', open);
      treeInfoButton.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    treeInfoButton.addEventListener('mouseenter', function () {
      showTreeInfo(true);
    });
    treeInfoButton.addEventListener('mouseleave', function () {
      if (!treeInfoPinned) showTreeInfo(false);
    });
    treeInfoButton.addEventListener('focus', function () {
      showTreeInfo(true);
    });
    treeInfoButton.addEventListener('blur', function () {
      treeInfoPinned = false;
      showTreeInfo(false);
    });
    treeInfoButton.addEventListener('click', function () {
      treeInfoPinned = !treeInfoPinned;
      showTreeInfo(treeInfoPinned);
    });
    FB.paintFaces($('gm-body'), s);

    /* A wide genealogy is a canvas as much as a list. Mouse users can grab
       any non-interactive part of a tree viewport and pan in either axis;
       controls and portraits retain their ordinary click behavior. */
    if (!FB.isTouch) {
      const canvases = $('gm-body').querySelectorAll('.ftwrap');
      for (let i = 0; i < canvases.length; i++) {
        const canvas = canvases[i];
        canvas.classList.add('family-tree-canvas');
        canvas.addEventListener('mousedown', function (event) {
          if (event.button !== 0 || event.target.closest(
            'button, input, select, textarea, a, [tabindex]')) return;
          const startX = event.clientX;
          const startY = event.clientY;
          const startLeft = canvas.scrollLeft;
          const startTop = canvas.scrollTop;
          canvas.classList.add('is-panning');
          event.preventDefault();

          function move(moveEvent) {
            canvas.scrollLeft = startLeft - (moveEvent.clientX - startX);
            canvas.scrollTop = startTop - (moveEvent.clientY - startY);
          }
          function finish() {
            canvas.classList.remove('is-panning');
            document.removeEventListener('mousemove', move);
            document.removeEventListener('mouseup', finish);
            window.removeEventListener('blur', finish);
          }
          document.addEventListener('mousemove', move);
          document.addEventListener('mouseup', finish);
          window.addEventListener('blur', finish);
        });
      }
    }

    function setBranch(toggle, open) {
      const stem = toggle.nextElementSibling;
      const kids = stem && stem.nextElementSibling;
      if (!kids || !kids.classList.contains('ftkids')) return;
      kids.hidden = !open;
      stem.hidden = !open;
      requestPlayedFamilyPath();
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      toggle.children[0].textContent = open ? '−' : '+';
      const c = s.chars[toggle.getAttribute('data-ft-toggle')];
      toggle.children[1].textContent = FB.T(open
        ? 'Collapse {name}’s branch' : 'Expand {name}’s branch', {
          name:c ? c.name : FB.T('this family')
        });
    }

    function revealChip(chipNode) {
      let node = chipNode && chipNode.parentElement;
      while (node && node !== $('gm-body')) {
        if (node.classList && node.classList.contains('ftkids') && node.hidden) {
          const stem = node.previousElementSibling;
          const toggle = stem && stem.previousElementSibling;
          if (toggle && toggle.hasAttribute('data-ft-toggle')) {
            setBranch(toggle, true);
          }
        }
        node = node.parentElement;
      }
    }

    function jumpToCharacter(cid) {
      if (!cid) return;
      const body = $('gm-body');
      const chips = body.querySelectorAll('.ftchip[data-cid]');
      let target = null;
      for (let i = 0; i < chips.length; i++) {
        if (chips[i].getAttribute('data-cid') === cid) {
          target = chips[i];
          break;
        }
      }
      if (!target) return;
      revealChip(target);
      const previous = body.querySelector('.ftchip.search-hit');
      if (previous) previous.classList.remove('search-hit');
      target.classList.add('search-hit');
      target.focus({ preventScroll:true });
      /* scrollIntoView is inconsistent across nested overflow containers in
         mobile WebViews. Move the tree canvas and modal body explicitly so
         the selected person, rather than the canvas origin, opens in view. */
      const wrap = target.closest('.ftwrap');
      if (wrap) {
        const wrapRect = wrap.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        wrap.scrollLeft += targetRect.left + targetRect.width / 2 -
          (wrapRect.left + wrapRect.width / 2);
        wrap.scrollTop += targetRect.top + targetRect.height / 2 -
          (wrapRect.top + wrapRect.height / 2);
      }
      const bodyRect = body.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      body.scrollTop += targetRect.top + targetRect.height / 2 -
        (bodyRect.top + bodyRect.height / 2);
    }

    const toggles = $('gm-body').querySelectorAll('[data-ft-toggle]');
    for (let i = 0; i < toggles.length; i++) {
      toggles[i].addEventListener('click', function () {
        setBranch(toggles[i],
          toggles[i].getAttribute('aria-expanded') !== 'true');
      });
    }
    const jumps = $('gm-body').querySelectorAll('[data-ft-jump]');
    for (let i = 0; i < jumps.length; i++) {
      jumps[i].addEventListener('click', function () {
        jumpToCharacter(jumps[i].getAttribute('data-ft-jump'));
      });
    }
    if (savedView) {
      for (let i = 0; i < toggles.length && i < savedView.expanded.length; i++) {
        setBranch(toggles[i], savedView.expanded[i]);
      }
      /* openModal's normal first-control focus is queued. Restore the tree
         viewport immediately after it so Back returns to the exact working
         position instead of pulling the toolbar into view. */
      setTimeout(function () {
        if (savedView.focusCid) {
          const focusChips = $('gm-body').querySelectorAll('.ftchip[data-cid]');
          let focusChip = null;
          for (let i = 0; i < focusChips.length; i++) {
            if (focusChips[i].getAttribute('data-cid') === savedView.focusCid) {
              focusChip = focusChips[i];
              break;
            }
          }
          if (focusChip) focusChip.focus({ preventScroll:true });
        }
        const restoredWraps = $('gm-body').querySelectorAll('.ftwrap');
        for (let i = 0; i < restoredWraps.length && i < savedView.wraps.length; i++) {
          restoredWraps[i].scrollLeft = savedView.wraps[i].left;
          restoredWraps[i].scrollTop = savedView.wraps[i].top;
        }
        $('gm-body').scrollTop = savedView.bodyTop;
      }, 0);
    } else {
      /* A lineage-rooted tree can place the active life many generations
         below and far across the opening viewport. Every fresh opening begins
         at the person the player is actually controlling; Back restoration
         above deliberately keeps the user's later pan position instead. Wait
         until openModal's queued focus and the tree's first layout have both
         completed. */
      setTimeout(function () {
        window.requestAnimationFrame(function () {
          jumpToCharacter(me.id);
        });
      }, 0);
    }
  };

  /* ---------- map filters: what a selection highlights ---------- */
  let mapMode = 'realm'; // one of FILTER_MAP_MODES

  /* is pid held by the player or by one of the player's vassals? */
  function inPlayerRealm(s, pid) {
    const holdId = (s.holder && s.holder[pid]) || s.owner[pid];
    if (holdId === 'player') return true; // your own lands sit inside his realm
    const chain = FB.liegeChain(s, holdId);
    for (const cid of chain) if (s.realms[cid] && s.realms[cid].liege === 'player') return true;
    return false;
  }

  /* is pid part of the player's liege's sub-realm (his lands + his vassals')? */
  function inLiegeRealm(s, pid) {
    if (!s.player.liege) return false;
    const holdId = (s.holder && s.holder[pid]) || s.owner[pid];
    if (holdId === 'player') return true; // your own lands sit inside his realm
    return FB.liegeChain(s, holdId).indexOf(s.player.liege) >= 0;
  }

  /* highlight group key for the current filter; null = no group */
  function mapGroupOf(pid) {
    const s = FB.state;
    if (!s) return null;
    if (mapMode === 'market') return 'market:' + pid;
    // the colors of these views are a key: nothing is shaded
    if (mapMode === 'weather' || mapMode === 'resources') return null;
    if (mapMode === 'mine') return inPlayerRealm(s, pid) ? 'player' : null;
    if (mapMode === 'liege') return inLiegeRealm(s, pid) ? 'liege' : null;
    // de jure modes: the whole duchy/kingdom lights up, wherever it lies;
    // wastelands and settled colonies have no duchy, so they stay dark
    if (mapMode === 'duchy') {
      const pr = FB.world.byId[pid];
      return pr && pr.duchy ? 'duchy:' + pr.duchy : null;
    }
    if (mapMode === 'kingdom') {
      const k = FB.dejureOf(pid).kingdom;
      return k ? 'kingdom:' + k : null;
    }
    if (mapMode === 'war') {
      const w = s.player && s.player.war;
      if (w && w.enemy) {
        if ((s.owner && s.owner[pid] === w.enemy) || (s.holder && s.holder[pid] === w.enemy)) {
          return 'war_enemy';
        }
      }
      return inPlayerRealm(s, pid) ? 'player' : null;
    }
    // realm: your own province lights YOUR realm, a foreign one its sovereign's
    return inPlayerRealm(s, pid) ? 'player' : (s.owner[pid] || null);
  }

  function mapHighlightColorOf(pid) {
    const s = FB.state;
    if (!s) return null;
    if (mapMode === 'war' && s.player && s.player.war && s.player.war.enemy) {
      if ((s.owner && s.owner[pid] === s.player.war.enemy) || (s.holder && s.holder[pid] === s.player.war.enemy)) {
        return '#c8352b';
      }
    }
    return null;
  }

  /* The realms at war with the realm that the map lights up for a county, in
     the views that light one up. For your lands under a liege the liege's
     enemies count too, as in the war line of the Land panel. */
  function mapEnemies(s, pid) {
    const group = pid && ['realm', 'mine', 'liege', 'war'].indexOf(mapMode) >= 0 ? mapGroupOf(pid) : null;
    if (!group || group === 'war_enemy') return { self:null, ids:[] };
    const self = group === 'liege' ? s.player.liege : group;
    let ids = FB.warOpponents(s, self);
    if (self === 'player' && s.owner[pid] !== 'player') ids = ids.concat(FB.warOpponents(s, s.owner[pid]));
    return { self:self, ids:ids.filter(function (id) { return id !== self; }) };
  }
  /* Select a county on the map with the group of the view and its enemies. */
  let shownEnemies = '', shownMembers = null;
  function selectOnMap(pid, color) {
    const s = FB.state, enemies = s ? mapEnemies(s, pid) : { self:null, ids:[] }, ids = enemies.ids;
    FB.map.select(pid, mapGroupOf, color, !ids.length ? null : function (id) {
      // up from the holder, the nearer side has the county: a rebel vassal's land is the enemy's
      let rid = s.holder && s.holder[id] || s.owner[id];
      for (let guard = 0; rid && guard < 20; guard++) {
        if (rid === enemies.self) return false;
        if (ids.indexOf(rid) >= 0) return true;
        rid = rid === 'player' ? s.player.liege : s.realms[rid] && s.realms[rid].liege;
      }
      return s.owner[id] !== enemies.self && ids.indexOf(s.owner[id]) >= 0;
    });
    shownEnemies = ids.join();
    shownMembers = FB.map.focusMembers;
  }
  /* A war may begin or end with no county changing hands: called with every
     refresh. A selection made elsewhere, such as a target picker's, stays. */
  function syncMapEnemies() {
    const M = FB.map, pid = M && M.selected;
    if (!FB.state || !pid || !M.focusGroupActive || M.focusMembers !== shownMembers) return;
    if (mapEnemies(FB.state, pid).ids.join() !== shownEnemies) selectOnMap(pid, mapHighlightColorOf(pid));
  }

  const MAPMODES = { realm: 'Realm', mine: 'Mine', liege: '{Term:liege}', duchy: 'De jure {term:duchy.other}', kingdom: 'De jure {term:kingdom.other}', war: 'War',
    weather: 'Weather', resources: 'Resources', market: 'Market' };
  // in panel order, which is also the order of the panel's letter keys
  const FILTER_MAP_MODES = ['realm', 'mine', 'liege', 'duchy', 'kingdom', 'war', 'weather', 'resources', 'market'];
  const MAP_LAYERS = ['events', 'weather'];
  const PANEL_OPTIONS = '[data-map-mode], [data-map-layer]';
  let mapFilterOverlayEventsInitialized = false;

  function mapFilterModeAvailable(mode) {
    const s = FB.state;
    if (!s) return false;
    if (mode === 'liege') return !!s.player.liege;
    if (mode === 'duchy' || mode === 'kingdom') return Object.keys(FB.titleLevels.table(mode)).length > 0;
    if (mode === 'war') return !!(s.player && s.player.war && s.player.war.enemy);
    if (mode === 'weather') return FB.mapOverlays.hasWeather();
    return FILTER_MAP_MODES.indexOf(mode) >= 0;
  }

  function mapFilterModeStatus(mode) {
    if (mode === 'realm') return 'Selected realm';
    if (mode === 'mine') return 'Your realm';
    if (mode === 'liege') return mapFilterModeAvailable(mode) ? '{Term:liege}’s realm' : 'No {term:liege}';
    if (mode === 'duchy' || mode === 'kingdom') return mapFilterModeAvailable(mode) ? 'De jure' : 'No title hierarchy';
    if (mode === 'war') return mapFilterModeAvailable(mode) ? 'Active war' : 'At peace';
    if (mode === 'weather') return mapFilterModeAvailable(mode) ? 'This season' : 'No weather here';
    if (mode === 'resources') return 'By county';
    if (mode === 'market') return 'Local prices';
    return '';
  }

  /* ---------- layers shown over any view ---------- */
  function mapLayerAvailable(layer) {
    const s = FB.state;
    if (!s) return false;
    if (layer === 'events') return FB.systemEnabled(s, 'tournaments');
    return layer === 'weather' && FB.mapOverlays.hasWeather();
  }
  function mapLayerOn(layer) {
    return layer === 'events' ? !!FB.map.eventsOverlay : FB.mapOverlays.weatherOn();
  }
  UI.toggleMapLayer = function (layer) {
    if (MAP_LAYERS.indexOf(layer) < 0 || !mapLayerAvailable(layer)) return false;
    if (layer === 'events') {
      FB.map.eventsOverlay = !FB.map.eventsOverlay;
      FB.map.request();
    } else FB.mapOverlays.setWeatherOn(!FB.mapOverlays.weatherOn());
    UI.renderMapFilterOverlay();
    return true;
  };

  UI.isMapFilterOverlayOpen = function () {
    const overlay = $('map-filter-controls');
    return !!(overlay && !overlay.classList.contains('hidden'));
  };

  function updateMapModeButton() {
    const button = $('btn-mapmode');
    if (!button) return;
    const open = UI.isMapFilterOverlayOpen();
    button.classList.toggle('on', open || mapMode !== 'realm');
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    button.title = FB.T('Map filters: {mode} (R)', {
      mode:FB.T(MAPMODES[mapMode] || MAPMODES.realm)
    });
    button.setAttribute('aria-label', button.title);
  }

  UI.renderMapFilterOverlay = function () {
    const overlay = $('map-filter-controls');
    if (!overlay) return;
    const options = overlay.querySelectorAll('[data-map-mode]');
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      const mode = option.getAttribute('data-map-mode');
      const available = mapFilterModeAvailable(mode);
      const statusText = FB.T(mapFilterModeStatus(mode));
      const status = option.querySelector('[data-map-filter-status]');
      /* a lexicon-named mode label follows the campaign's vocabulary */
      const label = option.querySelector('[data-map-filter-label]');
      if (label) label.textContent = FB.T(label.getAttribute('data-map-filter-label'));
      option.disabled = !available;
      option.setAttribute('aria-pressed', mode === mapMode ? 'true' : 'false');
      option.title = statusText;
      if (status) status.textContent = statusText;
      mapOptionKey(option, FILTER_MAP_MODES.indexOf(mode));
    }
    const layers = overlay.querySelectorAll('[data-map-layer]');
    for (let i = 0; i < layers.length; i++) {
      const option = layers[i], layer = option.getAttribute('data-map-layer');
      const available = mapLayerAvailable(layer), on = available && mapLayerOn(layer);
      // a world without tournaments has no events to show
      option.classList.toggle('hidden', layer === 'events' && !available);
      option.disabled = !available;
      option.setAttribute('aria-pressed', on ? 'true' : 'false');
      // the overlay shows the day; the Weather view above it says that it shows the season
      option.querySelector('[data-map-filter-status]').textContent = !available ? FB.T('No weather here')
        : on && layer === 'weather' ? FB.T('On: today’s weather') : FB.T(on ? 'On' : 'Off');
      mapOptionKey(option, FILTER_MAP_MODES.length + MAP_LAYERS.indexOf(layer));
    }
  };

  /* The panel's letter keys are the shared Q W E / A S D / Z X C grid in panel
     order, with Shift for the layers. The badge is added once. */
  function mapOptionKey(option, slot) {
    if (option.hasAttribute('aria-keyshortcuts')) return;
    const letter = 'QWEASDZXC'.charAt(slot % 9);
    option.setAttribute('aria-keyshortcuts', (slot >= 9 ? 'Shift+' : '') + letter);
    option.insertAdjacentHTML('beforeend', UI.hintFor(slot));
  }
  /* A grid letter pressed while the panel is open goes to the panel, whether
     or not an option answers to it. */
  UI.runMapFilterShortcut = function (slot, run) {
    if (slot < 0 || !UI.isMapFilterOverlayOpen()) return false;
    if (!run) return true;
    const layer = MAP_LAYERS[slot - FILTER_MAP_MODES.length];
    if (layer) UI.toggleMapLayer(layer);
    else if (FILTER_MAP_MODES[slot] && mapFilterModeAvailable(FILTER_MAP_MODES[slot])) {
      UI.setMapMode(FILTER_MAP_MODES[slot]);
    } else return true;
    const overlay = $('map-filter-controls');
    if (overlay.contains(document.activeElement)) {
      overlay.querySelectorAll(PANEL_OPTIONS)[slot].focus();
    }
    return true;
  };

  UI.setMapFilterOverlay = function (active) {
    const overlay = $('map-filter-controls');
    const button = $('btn-mapmode');
    if (!overlay || !FB.state) return;
    const visible = active === undefined ? !UI.isMapFilterOverlayOpen() : !!active;
    if (visible) {
      if (UI.setMusicOverlay && UI.isMusicOverlayOpen && UI.isMusicOverlayOpen()) {
        UI.setMusicOverlay(false);
      }
      if (UI.setFindOverlay && UI.isFindOverlayOpen && UI.isFindOverlayOpen()) {
        UI.setFindOverlay(false);
      }
    }
    overlay.classList.toggle('hidden', !visible);
    if (FB.map.marketGood) $('market-lens-controls').classList.toggle('hidden', visible);
    UI.renderMapFilterOverlay();
    updateMapModeButton();
    if (UI.layoutMapToasts) UI.layoutMapToasts();
    FB.map.request(); // map signs keep clear of the panel
    if (visible) {
      const selected = overlay.querySelector('[data-map-mode][aria-pressed="true"]:not(:disabled)');
      const first = overlay.querySelector('[data-map-mode]:not(:disabled)');
      if (selected || first) (selected || first).focus();
    } else if (overlay.contains(document.activeElement) && button) {
      button.focus();
    }
  };

  UI.toggleMapFilterOverlay = function () {
    UI.setMapFilterOverlay(!UI.isMapFilterOverlayOpen());
  };

  function handleOutsideMapFilterInteraction(event) {
    if (!UI.isMapFilterOverlayOpen()) return;
    const overlay = $('map-filter-controls');
    const button = $('btn-mapmode');
    const target = event.target;
    if (!target) return;
    if (overlay && (overlay === target || overlay.contains(target))) return;
    if (button && (button === target || button.contains(target))) return;
    // Canvas gestures keep the chooser available for comparing map views.
    // Pointer capture also routes the end of a pan back to this canvas.
    if (FB.map && target === FB.map.canvas) return;
    UI.setMapFilterOverlay(false);
  }

  UI.initMapFilterOverlayEvents = function () {
    const overlay = $('map-filter-controls');
    const closeButton = $('map-filter-close');
    if (!overlay || mapFilterOverlayEventsInitialized) return;
    mapFilterOverlayEventsInitialized = true;
    const options = overlay.querySelectorAll('[data-map-mode]');
    for (let i = 0; i < options.length; i++) {
      const option = options[i];
      option.addEventListener('click', function () {
        UI.setMapMode(option.getAttribute('data-map-mode'));
      });
    }
    const layers = overlay.querySelectorAll('[data-map-layer]');
    for (let i = 0; i < layers.length; i++) {
      const option = layers[i];
      option.addEventListener('click', function () {
        UI.toggleMapLayer(option.getAttribute('data-map-layer'));
      });
    }
    if (closeButton) {
      closeButton.addEventListener('click', function () {
        UI.setMapFilterOverlay(false);
      });
    }
    overlay.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        UI.setMapFilterOverlay(false);
        return;
      }
      const navigationKeys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];
      if (navigationKeys.indexOf(event.key) < 0) return;
      const available = Array.prototype.filter.call(
        overlay.querySelectorAll(PANEL_OPTIONS), function (option) {
          return !option.disabled;
        });
      if (!available.length) return;
      event.preventDefault();
      event.stopPropagation();
      let index = available.indexOf(document.activeElement);
      if (event.key === 'Home') index = 0;
      else if (event.key === 'End') index = available.length - 1;
      else {
        const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
        index = (Math.max(0, index) + step + available.length) % available.length;
      }
      available[index].focus();
    });
    document.addEventListener('pointerdown', handleOutsideMapFilterInteraction, true);
    document.addEventListener('click', handleOutsideMapFilterInteraction, true);
    UI.renderMapFilterOverlay();
    updateMapModeButton();
  };

  /* ---------- the key of the Weather and Resources views ----------
     On a wide map it lists each color with its picture, name and effects. On
     a phone it starts folded to one line of colors and pictures; a tap opens
     the names. Its colors and levels are also text on the county sheet. */
  let mapKeyOpen = false, mapKeyShown = '';
  function swatch(group, id, tint, moving) {
    const box = document.createElement('span');
    box.className = 'map-key-swatch';
    box.style.background = tint;
    box.appendChild(moving ? FB.mapIcons.movingElement(id, 20) : FB.mapIcons.element(group, id, 20));
    return box;
  }
  function mapKeyRow(list, picture, name, effects) {
    const row = document.createElement('li'), text = document.createElement('span');
    text.className = 'map-key-name';
    text.textContent = name;
    if (effects) {
      const small = document.createElement('small');
      small.textContent = effects;
      text.appendChild(small);
    }
    row.appendChild(picture);
    row.appendChild(text);
    row.title = name;
    list.appendChild(row);
  }
  function weatherKeyRows(list) {
    const known = FBDATA.weatherKinds || {}, look = FBDATA.mapOverlays.weather.kinds;
    const ids = Object.keys(look).filter(function (id) { return !!known[id]; });
    Object.keys(known).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    ids.forEach(function (id) {
      mapKeyRow(list, swatch('weather', id, known[id].tint || FBDATA.mapOverlays.resources.none),
        FB.weatherKindName(FB.state, id),
        FB.weatherEffectParts(FB.state, id, { battle:false }).slice(0, 2).join(', '));
    });
  }
  /* Under the season's kinds, the kinds of day that the overlay shows on the
     other views, on the color of their wash. They are few, so they move. */
  function dayKeyRows(key) {
    const kinds = FBDATA.dayWeatherKinds || {}, ids = Object.keys(kinds);
    if (!ids.length || FB.dayWeatherStep(FB.state.date) === null) return;
    const head = document.createElement('div'), list = document.createElement('ul');
    head.className = 'map-key-subhead';
    head.id = 'map-key-days-title';
    head.textContent = FB.T('Weather of the day, on the other views');
    list.className = 'map-key-days';
    list.setAttribute('aria-labelledby', head.id);
    ids.forEach(function (id) {
      mapKeyRow(list, swatch('weather', kinds[id].icon, kinds[id].wash || FBDATA.mapOverlays.resources.none, true),
        FB.dayWeatherKindName(FB.state, id), '');
    });
    key.appendChild(head);
    key.appendChild(list);
  }
  function resourceKeyRows(list, foot) {
    FB.countyResourceIds().forEach(function (id) {
      mapKeyRow(list, swatch('resource', id, FB.countyResourceKind(id).tint || FBDATA.mapOverlays.resources.none),
        FB.countyResourceName(FB.state, id), '');
    });
    function note(picture, text) {
      const item = document.createElement('span');
      item.appendChild(picture);
      item.appendChild(document.createTextNode(text));
      foot.appendChild(item);
    }
    const none = document.createElement('i');
    none.className = 'map-key-none';
    none.style.background = FBDATA.mapOverlays.resources.none;
    note(none, FB.T('none'));
    [FB.T('some'), FB.T('notable'), FB.T('rich')].forEach(function (text, i) {
      note(FB.mapIcons.levelElement(i + 1), text);
    });
  }
  UI.renderMapKey = function (force) {
    const key = $('map-key'), s = FB.state;
    if (!key) return;
    const shown = !!s && (mapMode === 'weather' || mapMode === 'resources');
    const stamp = shown ? [mapMode, s.date.year, s.date.season, FB.locale, mapKeyOpen].join('|') : '';
    if (!force && stamp === mapKeyShown) return;
    const focused = key.contains(document.activeElement) ? document.activeElement.id : '';
    mapKeyShown = stamp;
    key.classList.toggle('hidden', !shown);
    key.textContent = '';
    if (shown) {
      const weather = mapMode === 'weather';
      key.classList.toggle('map-key-resources', !weather);
      key.classList.toggle('folded', !mapKeyOpen);
      const head = document.createElement('div'), list = document.createElement('ul');
      head.className = 'map-key-head';
      head.innerHTML = '<b id="map-key-title">' + esc(FB.T(MAPMODES[mapMode])) + '</b><span>' +
        esc(weather ? FB.T('{season} {year}', { season:FB.seasonName(s.date.season), year:s.date.year })
          : FB.T('Color: the strongest')) + '</span>' +
        '<button type="button" class="btn small map-key-close" id="map-key-close" title="' +
        esc(FB.T('Back to realms')) + '" aria-label="' + esc(FB.T('Back to realms')) + '">✕</button>' +
        '<button type="button" class="map-key-fold" id="map-key-fold" aria-expanded="' +
        (mapKeyOpen ? 'true' : 'false') + '" aria-label="' +
        esc(mapKeyOpen ? FB.T('Hide the names') : FB.T('Show the names')) + '">' +
        (mapKeyOpen ? '▴' : '▾') + '</button>';
      key.appendChild(head);
      key.appendChild(list);
      if (weather) {
        weatherKeyRows(list);
        dayKeyRows(key);
      } else {
        const foot = document.createElement('div');
        foot.className = 'map-key-foot';
        resourceKeyRows(list, foot);
        key.appendChild(foot);
      }
      $('map-key-close').addEventListener('click', function () {
        UI.setMapMode('realm');
        $('btn-mapmode').focus();
      });
      $('map-key-fold').addEventListener('click', function () {
        mapKeyOpen = !mapKeyOpen;
        UI.renderMapKey();
      });
      if (focused && $(focused)) $(focused).focus();
    }
    if (UI.layoutMapToasts) UI.layoutMapToasts();
    FB.map.request(); // map signs keep clear of the key
  };

  /* The Market view's basket picker stands in the panel's corner, so it waits
     while the panel is open. */
  function marketLensControls(active) {
    const controls = $('market-lens-controls');
    if (controls) controls.classList.toggle('hidden', !active || UI.isMapFilterOverlayOpen());
    if (active && UI.setMusicOverlay) UI.setMusicOverlay(false);
    if (UI.layoutMapToasts) UI.layoutMapToasts();
    const selector = $('market-lens-good');
    if (selector && active) {
      const ids = Object.keys(FBDATA.marketGoods || {});
      ids.sort(function (a, b) {
        const ao = Number(FBDATA.marketGoods[a].order) || 0;
        const bo = Number(FBDATA.marketGoods[b].order) || 0;
        return ao - bo || (a < b ? -1 : a > b ? 1 : 0);
      });
      let options = '';
      for (let i = 0; i < ids.length; i++) {
        const def = FBDATA.marketGoods[ids[i]];
        options += '<option value="' + esc(ids[i]) + '">' +
          esc((def.icon || '') + ' ' +
            dt(FB.state, 'marketGood', ids[i], def, 'name')) + '</option>';
      }
      selector.innerHTML = options;
      if (!FB.map.marketGood || !FBDATA.marketGoods[FB.map.marketGood]) {
        FB.map.marketGood = ids[0] || null;
      }
      selector.value = FB.map.marketGood;
    }
    if (FB.map && !active) FB.map.marketGood = null;
  }

  UI.setMarketLens = function (active) {
    if (!FB.state) return;
    mapMode = active === false ? 'realm' : 'market';
    FB.mapOverlays.setView(null);
    FB.map.setDejureBorders(null);
    if (mapMode === 'market') {
      if (UI.setFindOverlay && UI.isFindOverlayOpen && UI.isFindOverlayOpen()) {
        UI.setFindOverlay(false);
      }
      if (UI.isMapFilterOverlayOpen()) UI.setMapFilterOverlay(false);
    }
    marketLensControls(mapMode === 'market');
    updateMapModeButton();
    UI.renderMapFilterOverlay();
    UI.renderMapKey();
    const targetPid = FB.map.selected || FB.state.player.provinceId;
    selectOnMap(targetPid, mapHighlightColorOf(targetPid));
    FB.map.request();
  };

  /* the player's strongest claim among the de jure titles of one level
     (most counties held, ties to the smallest title) — for the filter toast */
  function bestDejureClaim(s, mode) {
    let best = null;
    function offer(name, pr) {
      if (!pr.have) return;
      if (!best || pr.have > best.pr.have ||
          (pr.have === best.pr.have && pr.total < best.pr.total)) best = { name: name, pr: pr };
    }
    if (mode === 'duchy') {
      for (const did in FBDATA.duchies) {
        const pr = FB.duchyProgress(s, did);
        if (pr.titled) offer(FBDATA.duchies[did].name, pr);
      }
    } else {
      for (const kid in FBDATA.kingdoms) offer(FBDATA.kingdoms[kid].name, FB.kingdomProgress(s, kid));
    }
    return best;
  }

  UI.setMapMode = function (next) {
    const s = FB.state;
    if (!s || FILTER_MAP_MODES.indexOf(next) < 0) return false;
    if (next === 'liege' && !s.player.liege) {
      UI.toast(FB.T('🗺 You answer to no one — no {term:liege} to show.'));
      return false;
    }
    if (next === 'war' && !(s.player && s.player.war && s.player.war.enemy)) {
      UI.toast(FB.T('🗺 At peace — no active war to show.'));
      return false;
    }
    if (next === 'weather' && !mapFilterModeAvailable(next)) return false;
    // the Market view closes the panel and brings up its basket picker
    if (next === 'market') {
      UI.setMarketLens(true);
      return true;
    }
    mapMode = next;
    FB.mapOverlays.setView(next);
    FB.map.setDejureBorders(next);
    marketLensControls(false);
    updateMapModeButton();
    UI.renderMapFilterOverlay();
    UI.renderMapKey();
    let toastText = '🗺 Map filter: {mode}';
    let toastParams = { mode: FB.T(MAPMODES[mapMode]) };
    let selectProvId = FB.map.selected || s.player.provinceId;

    if (mapMode === 'war') {
      const w = s.player && s.player.war;
      const en = w && s.realms && s.realms[w.enemy];
      const enemyName = en ? en.name : (w ? w.enemy : '?');
      toastText = '🗺 {mode} — at war with {enemy}';
      toastParams = { mode: toastParams.mode, enemy: enemyName };

      let enemyProv = en && en.capital;
      if (!enemyProv || !FB.world || !FB.world.byId || !FB.world.byId[enemyProv] || (s.owner && s.owner[enemyProv] !== w.enemy)) {
        if (FB.world && FB.world.provs) {
          for (let i = 0; i < FB.world.provs.length; i++) {
            const pid = FB.world.provs[i].id;
            if ((s.owner && s.owner[pid] === w.enemy) || (s.holder && s.holder[pid] === w.enemy)) {
              enemyProv = pid;
              break;
            }
          }
        }
      }
      if (!enemyProv && en && en.capital) enemyProv = en.capital;
      if (enemyProv) {
        selectProvId = enemyProv;
        if (FB.map && FB.map.centerOn) FB.map.centerOn(enemyProv, 2.0);
      }
    } else if ((mapMode === 'duchy' || mapMode === 'kingdom') && s.player.provs && s.player.provs.length) {
      const claim = bestDejureClaim(s, mapMode);
      if (claim) {
        toastText = '🗺 {mode} — your best claim: {name}, {held} (need {need})';
        toastParams = { mode: toastParams.mode, name: claim.name,
          held: ofCountiesText(s, claim.pr.have, claim.pr.total), need: claim.pr.need };
      }
    }
    UI.toast(toastText, toastParams);
    selectOnMap(selectProvId, mapHighlightColorOf(selectProvId));
    if (FB.map && FB.map.request) FB.map.request();
    return true;
  };

  let selectedProv = null;
  let inspectedCountyHost = null;
  let countyHostSort = 'name';
  UI.selectProvince = function (pid) {
    /* System reach telemetry: a place opened by the player. */
    if (selectedProv !== pid && FB.game && FB.game.noteSystemUse) FB.game.noteSystemUse('map_place');
    selectedProv = pid;
    selectOnMap(pid);
    setTab('prov');
  };

  UI.highlightEnemyRealm = function (rid) {
    const s = FB.state;
    if (!s) return;
    if (!rid && s.player && s.player.war) rid = s.player.war.enemy;
    if (!rid) return;
    const en = s.realms && s.realms[rid];
    let provId = en && en.capital;
    if (!provId || !FB.world || !FB.world.byId || !FB.world.byId[provId] || (s.owner && s.owner[provId] !== rid)) {
      if (FB.world && FB.world.provs) {
        for (let i = 0; i < FB.world.provs.length; i++) {
          const pid = FB.world.provs[i].id;
          if ((s.owner && s.owner[pid] === rid) || (s.holder && s.holder[pid] === rid)) {
            provId = pid;
            break;
          }
        }
      }
    }
    if (!provId && en && en.capital) provId = en.capital;
    if (provId && FB.world && FB.world.byId && FB.world.byId[provId]) {
      if (FB.map) {
        if (FB.map.centerOn) FB.map.centerOn(provId, 2.0);
        if (FB.map.select) {
          FB.map.select(provId, function (pid) {
            return (s.owner && s.owner[pid] === rid) ? rid : ((s.holder && s.holder[pid] === rid) ? rid : null);
          }, '#c8352b');
        }
        if (FB.map.request) FB.map.request();
      }
    }
  };

  /* The kingdom twin of the shared ofCountiesText. */
  function ofKingdomsText(s, have, total) {
    return FB.renderMessage(FB.msg('fx.ui.of_total_kingdoms', {
      forms: {
        select: 'plural', param: 'total', cases: {
          one: '{have} of {total} {term:kingdom}',
          other: '{have} of {total} {term:kingdom.other}'
        }
      }
    }, { have: have, total: total }), { state: s, viewer: s.player.charId });
  }

  /* what the tapped county feeds: have/need toward its duke, king, emperor —
     the same rules rankElevationStatus uses for claims. Shown only to landed
     players with an active stake in that title (have > 0); a landless dreamer or
     uninvolved foreigner has no claim to weigh */
  function dejureNotes(s, dj) {
    if (!dj.duchy) return '';
    const indep = FB.isPlayerSovereign(s);
    let out = '';
    function note(text) { return '<div class="progressnote">' + esc(text) + '</div>'; }
    const dp = FB.duchyProgress(s, dj.duchy), dname = FBDATA.duchies[dj.duchy].name;
    if (dp.have > 0) {
      if (!dp.titled) {
        out += note(FB.T('⚜ {name} is one county alone — no {term:duke}’s title to claim.',
          { name: dname }));
      } else if (dp.have >= dp.need) {
        out += note(FB.T('⚜ {name}: you hold the majority, {held}.',
          { name: dname, held: ofCountiesText(s, dp.have, dp.total) }));
      } else {
        out += note(FB.T('⚜ {name}: you hold {held} — {need} qualify you to claim the {term:duchy}.',
          { name: dname, held: ofCountiesText(s, dp.have, dp.total), need: dp.need }));
      }
    }
    if (dj.kingdom) {
      const kp = FB.kingdomProgress(s, dj.kingdom), kname = FBDATA.kingdoms[dj.kingdom].name;
      if (kp.have > 0) {
        if (kp.have >= kp.need) {
          out += note(indep
            ? FB.T('👑 {name}: you hold the majority, {held}.',
              { name: kname, held: ofCountiesText(s, kp.have, kp.total) })
            : FB.T('👑 {name}: you hold the majority, {held} — independence would let you claim its crown.',
              { name: kname, held: ofCountiesText(s, kp.have, kp.total) }));
        } else {
          out += note(FB.T('👑 {name}: you hold {held} — {need} and independence qualify you to claim the crown.',
            { name: kname, held: ofCountiesText(s, kp.have, kp.total), need: kp.need }));
        }
      }
    }
    if (dj.empire) {
      const ep = FB.empireProgress(s, dj.empire), ename = FBDATA.empires[dj.empire].name;
      if (ep.have > 0) {
        if (ep.have >= ep.need) {
          out += note(indep
            ? FB.T('🦅 {name}: you rule {share} — the imperial majority.',
              { name: ename, share: ofKingdomsText(s, ep.have, ep.total) })
            : FB.T('🦅 {name}: you rule {share} — independence would let you claim imperial recognition.',
              { name: ename, share: ofKingdomsText(s, ep.have, ep.total) }));
        } else {
          out += note(FB.T('🦅 {name}: you rule {share} — {need} and independence qualify you to claim the {term:empire}.',
            { name: ename, share: ofKingdomsText(s, ep.have, ep.total), need: ep.need }));
        }
      }
    }
    return out;
  }

  /* Political notables for the Land panel are resolved from the live realm
     tree. This stays presentation-only: no roster is saved, and ordinary map
     browsing never asks provNotables to generate local characters. */
  function landRulerRealm(s, rid) {
    return s.realms && s.realms[rid];
  }
  function landRulerValid(s, rid) {
    if (rid === 'player') {
      const me = s.player && s.chars && s.chars[s.player.charId];
      return !!(me && !me.dead);
    }
    const r = landRulerRealm(s, rid);
    const c = FB.realmRulerCharacterSnapshot &&
      FB.realmRulerCharacterSnapshot(s, rid);
    return !!(r && r.alive && c);
  }
  function landRulerLiege(s, rid) {
    if (rid === 'player') {
      const playerRealm = landRulerRealm(s, 'player');
      return (playerRealm && playerRealm.alive && playerRealm.liege) ||
        (s.player && s.player.liege) || null;
    }
    const r = landRulerRealm(s, rid);
    return r && r.alive ? (r.liege || null) : null;
  }
  function landRulerRealmName(s, rid) {
    const r = landRulerRealm(s, rid);
    if (r && r.name) return r.name;
    return rid === 'player' ? FB.T('Your realm') : rid;
  }
  function landRulers(s, pid) {
    const out = [], seen = {};
    const holder = (s.holder && s.holder[pid]) ||
      (s.owner && s.owner[pid]);
    if (!holder) return out;
    function add(rid, kind, subject) {
      if (!rid || seen[rid] || !landRulerValid(s, rid)) return false;
      seen[rid] = 1;
      out.push({ id:rid, kind:kind, subject:subject || null });
      return true;
    }

    add(holder, 'holder', null);

    /* The county context follows upward only. A sovereign player's broad
       direct-vassal roster has its own compact contribution summary below. */
    let subject = holder, liege = landRulerLiege(s, holder), guard = 0;
    while (liege && guard++ < 20) {
      if (!add(liege, 'liege', subject)) break;
      subject = liege;
      liege = landRulerLiege(s, liege);
    }
    return out;
  }
  function landVassalSummary(s, holder) {
    if (holder !== 'player' || !FB.governanceEligible ||
        !FB.governanceEligible(s) || !FB.playerVassals ||
        !FB.vassalLevyContribution || !FB.vassalTaxContribution) return null;
    const entries = FB.playerVassals(s).map(function (rid) {
      return {
        realmId:rid,
        name:landRulerRealmName(s, rid),
        levy:FB.vassalLevyContribution(s, rid),
        tax:FB.vassalTaxContribution(s, rid)
      };
    });
    if (!entries.length) return null;
    entries.sort(function (a, b) {
      if (a.levy !== b.levy) return b.levy - a.levy;
      if (a.tax !== b.tax) return b.tax - a.tax;
      const an = String(a.name).toLowerCase();
      const bn = String(b.name).toLowerCase();
      if (an < bn) return -1;
      if (an > bn) return 1;
      return a.realmId < b.realmId ? -1 :
        (a.realmId > b.realmId ? 1 : 0);
    });
    return {
      entries:entries,
      levy:entries.reduce(function (sum, item) { return sum + item.levy; }, 0),
      tax:entries.reduce(function (sum, item) { return sum + item.tax; }, 0)
    };
  }
  function landVassalSummaryHtml(s, summary) {
    let h = '<div class="land-vassal-summary"><div class="land-vassal-summary-head">' +
      '<div><strong>' + esc(FB.T('Your {term:vassal.other}')) + '</strong><span>' +
      esc(summary.entries.length === 1 ? FB.T('1 direct {term:vassal}') :
        FB.T('{count} direct {term:vassal.other}', { count:summary.entries.length })) +
      '</span></div><button type="button" class="btn small" ' +
      'data-land-vassals="1">' + esc(FB.T('View all {term:vassal.other}')) +
      ' &rarr;</button></div><div class="land-vassal-totals"><span>' +
      esc(FB.T('{levy} levy', { levy:menText(s, summary.levy) })) +
      '</span><span>' + esc(FB.T('{tax} tax per season', {
        tax:FB.money(Math.round(summary.tax * 100) / 100)
      })) + '</span></div><div class="land-vassal-summary-list">';
    const visibleCount = Math.min(3, summary.entries.length);
    for (let i = 0; i < summary.entries.length; i++) {
      const item = summary.entries[i];
      const share = summary.levy > 0
        ? Math.round(item.levy / summary.levy * 100) : 0;
      h += '<button type="button" class="land-vassal-summary-row"' +
        (i < visibleCount ? '' : ' data-land-vassal-extra="1" hidden') +
        ' data-liege="' +
        esc(item.realmId) + '" title="' +
        esc(FB.T('Open this realm ruler’s sheet')) + '"><span>' +
        esc(item.name) + '</span><b>' + esc(FB.T('{levy} · {share}%', {
          levy:menText(s, item.levy), share:share
        })) + '</b></button>';
    }
    if (summary.entries.length > visibleCount) {
      h += '<button type="button" class="land-vassal-more" ' +
        'data-land-vassal-toggle="1" aria-expanded="false" aria-label="' +
        esc(FB.T('Show all {count} direct {term:vassal.other}', {
          count:summary.entries.length
        })) + '">' + esc(FB.T('+{count} more', {
          count:summary.entries.length - visibleCount
        })) + '</button>';
    }
    return h + '</div></div>';
  }
  function landRulerRelationship(s, entry) {
    const subject = landRulerRealmName(s, entry.subject);
    if (entry.kind === 'holder') {
      return landRulerLiege(s, entry.id)
        ? FB.T('Holds this county')
        : FB.T('Holds this county · sovereign');
    }
    return landRulerLiege(s, entry.id)
      ? FB.T('{Term:liege} of {realm}', { realm:subject })
      : FB.T('Sovereign over {realm}', { realm:subject });
  }
  function landRulerRow(s, entry) {
    const rid = entry.id;
    const relationship = landRulerRelationship(s, entry);
    const realmName = landRulerRealmName(s, rid);
    let art, heading, age, martial, action, standing;
    if (rid === 'player') {
      const me = s.chars[s.player.charId];
      art = FB.faceTag(me, 44, 50);
      heading = FB.T('{title} · {name}', {
        title:FB.styledTitle(s), name:FB.fullName(me)
      });
      age = FB.ageOf(me, s.date.year);
      martial = FB.skillOf(me, 'mar');
      action = ' data-cid="' + esc(me.id) + '" title="' +
        esc(FB.T('Open your character sheet')) + '"';
      standing = '<span class="cop op-mid">' + esc(FB.T('You')) + '</span>';
    } else {
      const r = landRulerRealm(s, rid);
      const ruler = FB.realmRulerCharacterSnapshot(s, rid);
      const value = FB.standingOf(s, { kind:'realm', id:rid });
      art = FB.faceTag(ruler, 44, 50);
      heading = FB.T('{title} {name}', {
        title:FB.realmRankTitle(s, r), name:ruler.name
      });
      age = FB.ageOf(ruler, s.date.year);
      martial = FB.skillSnapshot
        ? FB.skillSnapshot(s, ruler, 'mar') : FB.skillOf(ruler, 'mar');
      action = ' data-liege="' + esc(rid) + '" title="' +
        esc(FB.T('Open this realm ruler’s sheet')) + '"';
      standing = '<span class="cop ' + standingClass(value) + '">' +
        esc(FB.T('Standing {standing}', {
          standing:standingText(value)
        })) + '</span>';
    }
    return '<button type="button" class="charrow actionbtn land-ruler-row"' +
      action + '>' + art + '<span class="land-ruler-copy"><span class="cname">' +
      esc(heading) + '</span><br>' +
      '<span class="cmeta">' + esc(FB.T('{realm} · {relationship}', {
        realm:realmName, relationship:relationship
      })) + '</span><br><span class="cmeta">' +
      esc(FB.T('age {age} · ⚔ martial {martial}', {
        age:age, martial:martial
      })) + '</span></span>' + standing + '</button>';
  }

  function capitalRelocationTerms(status) {
    return FB.T(
      '{prestige} prestige · {opinion} popular opinion · {standing} Standing for every direct {term:vassal}',
      {
        prestige:status.prestigeCost,
        opinion:signedNumber(status.popularOpinion),
        standing:standingValue(status.vassalFavor)
      });
  }

  function capitalRelocationMonopolyName(s, record) {
    const def = record && FBDATA.careers[record.profession];
    return def ? dt(s, 'career', record.profession, def, 'name') :
      FB.T('Unknown profession');
  }

  UI.showCapitalRelocation = function (destinationId) {
    const s = FB.state;
    const status = FB.capitalRelocationStatus(s, destinationId);
    if (!status.ok) {
      UI.toast(status.reason);
      UI.refresh();
      return;
    }
    const from = FB.world.byId[status.fromId];
    const destination = FB.world.byId[destinationId];
    const vassalNames = status.vassals.map(function (vassal) {
      return vassal.name;
    });
    let facts = kv('From', esc(from.name)) + kv('To', esc(destination.name)) +
      kv('Prestige', esc(signedNumber(-status.prestigeCost))) +
      kv('Popular support', esc(signedNumber(status.popularOpinion))) +
      kv('Standing with every direct {term:vassal}', esc(vassalNames.length
        ? standingValue(status.vassalFavor) : FB.T('No direct {term:vassal.other}')));
    if (vassalNames.length) {
      facts += rawKv(FB.T('Affected direct {term:vassal.other} ({count})', { count:vassalNames.length }),
        esc(vassalNames.join(', ')));
    }
    if (status.householdOnly) {
      facts += '<div class="progressnote">' + esc(FB.T(
        'Your capital is already at {destination}. This move brings your household there.',
        { destination:destination.name })) + '</div>';
    }
    if (status.incomingMonopoly) {
      facts += '<div class="progressnote warnote">' + esc(FB.T(
        'Your incoming {profession} monopoly is tied to {province} and will end immediately when the household leaves.',
        {
          profession:capitalRelocationMonopolyName(
            s, status.incomingMonopoly),
          province:from.name
        })) + '</div>';
    }
    let h = reviewFactsCard(FB.T('Capital and household home'), facts, ' data-capital-relocation') +
      reviewActionsHtml(reviewActionCardHtml({
        id:'capital-relocation-confirm',
        label:status.householdOnly
          ? FB.T('Move the household to {destination}', { destination:destination.name })
          : FB.T('Move the capital to {destination}', { destination:destination.name }),
        note:FB.T('{prestige} prestige now · this ruler’s only voluntary move', { prestige:status.prestigeCost }),
        details:'<p>' + esc(FB.T(
          'This is this ruler’s only voluntary capital move. Succession gives the next ruler one new choice. County ownership, titles, buildings, and property do not move with the household.')) + '</p>'
      })) +
      '<div class="gm-footer"><button type="button" class="btn" id="capital-relocation-cancel">' +
      esc(status.householdOnly
        ? FB.T('Keep the household in {from}', { from:from.name })
        : FB.T('Keep the capital in {from}', { from:from.name })) +
      '</button></div>';
    openModal(status.householdOnly
      ? FB.T('Move household to {destination}?', { destination:destination.name })
      : FB.T('Move capital to {destination}?', { destination:destination.name }), h);
    $('capital-relocation-confirm').addEventListener('click', function () {
      const live = FB.capitalRelocationStatus(FB.state, destinationId);
      if (!live.ok || !FB.relocatePlayerCapital(FB.state, destinationId)) {
        UI.closeModal();
        UI.toast(live.reason || FB.T('The capital can no longer be moved.'));
        UI.refresh();
        return;
      }
      FB.refreshLiveRules(FB.state);
      UI.closeModal();
    });
    $('capital-relocation-cancel').addEventListener('click', UI.closeModal);
  };

  function landKv(label, value, detail) {
    return '<div class="kv land-kv' + (detail ? ' land-kv-detail' : '') +
      '"><span>' + esc(FB.T(label)) + '</span><b>' + SH.leadingMinus(value) + '</b></div>';
  }

  /* The county's season and weather rows in a wrapper of their own, so a live
     tick can bring them up to date without rebuilding the Land panel. */
  function countySeasonSection(s, pid) {
    return '<div data-county-season-rows="' + esc(pid) + '" data-season="' +
      esc(seasonKey(s)) + '">' + countySeasonRows(s, pid) + '</div>';
  }
  function seasonKey(s) { return s.date.year + '-' + s.date.season; }
  function countySeasonRows(s, pid) {
    return landKv('Local season', esc(FB.localSeasonText(s, pid))) + countyWeatherRows(s, pid);
  }

  // the picture of today's kind of day, or '' for none
  function dayWeatherSign(s, pid) {
    const def = (FBDATA.dayWeatherKinds || {})[FB.dayWeatherAt(s, pid)];
    return def && FB.mapIcons.has('weather', def.icon) ? def.icon : '';
  }
  // put the pictures into places that have none yet
  function paintWeatherSigns(root) {
    root.querySelectorAll('[data-weather-sign]').forEach(function (place) {
      const id = place.getAttribute('data-weather-sign');
      if (id && !place.firstChild) place.appendChild(FB.mapIcons.movingElement(id, 18));
    });
  }

  /* The panel is kept while days pass. Today's weather is read again only when
     its step changes (FB.dayWeatherStep), and all the rows when the season
     does, with open Details and the focus kept. */
  let shownCountyDay = null;
  function refreshLiveCountyWeather() {
    const s = FB.state;
    if (!s || SH.activeTab !== 'prov') return;
    const rows = $('tab-prov').querySelector('[data-county-season-rows]');
    if (!rows) return;
    const season = seasonKey(s), key = season + '/' + FB.dayWeatherStep(s.date);
    if (shownCountyDay && shownCountyDay.rows === rows && shownCountyDay.state === s &&
        shownCountyDay.key === key) return;
    shownCountyDay = { rows:rows, state:s, key:key };
    const pid = rows.getAttribute('data-county-season-rows');
    if (rows.getAttribute('data-season') === season) {
      const today = rows.querySelector('[data-county-today]');
      const text = today ? FB.dayWeatherText(s, pid) : '';
      if (today && today.textContent !== text) today.textContent = text;
      const place = today && rows.querySelector('[data-weather-sign]'), sign = place ? dayWeatherSign(s, pid) : '';
      if (place && place.getAttribute('data-weather-sign') !== sign) {
        place.setAttribute('data-weather-sign', sign);
        place.textContent = '';
        paintWeatherSigns(rows);
      }
      const details = today && rows.querySelector('[data-county-today-details]');
      if (details) details.innerHTML = todayDetailsHtml(s, pid, text);
      const outlook = rows.querySelector('[data-county-outlook-card]');
      if (outlook) {
        const list = FB.dayWeatherOutlook(s, pid);
        outlook.classList.toggle('hidden', !list.length);
        outlook.querySelector('[data-county-outlook]').innerHTML = outlookLinesHtml(s, list);
        outlook.querySelector('[data-county-outlook-details]').innerHTML = outlookDetailsHtml(s, pid, list);
      }
      return;
    }
    const open = [], active = document.activeElement;
    const focused = active && rows.contains(active) ? active.getAttribute('aria-controls') : null;
    rows.querySelectorAll('.settcard-info[aria-expanded="true"]').forEach(function (btn) {
      open.push(btn.getAttribute('aria-controls'));
    });
    rows.setAttribute('data-season', season);
    rows.innerHTML = countySeasonRows(s, pid);
    paintWeatherSigns(rows);
    if (SH.bindCardInfoToggles) SH.bindCardInfoToggles(rows);
    rows.querySelectorAll('.settcard-info').forEach(function (btn) {
      const id = btn.getAttribute('aria-controls');
      if (open.indexOf(id) >= 0) btn.click();
      if (id === focused) btn.focus();
    });
  }

  /* The outlook on the next days (FB.dayWeatherOutlook), a line for each step
     with its chance to be right, for example "Spring 11 to 13: Rain 78% chance". */
  function outlookLinesHtml(s, list) {
    return list.map(function (entry) {
      return '<span class="weather-outlook-line" data-weather-outlook="' + entry.step + '">' +
        esc(FB.dayWeatherOutlookText(s, entry)) + ' <span data-weather-outlook-confidence>' +
        esc(FB.T('{percent}% chance', { percent:Math.round(entry.accuracy * 100) })) + '</span></span>';
    }).join('');
  }

  /* What each kind of day in the outlook does, what the snow on the ground
     adds, and who reads the weather. */
  function outlookDetailsHtml(s, pid, list) {
    if (!list.length) return '';
    const ground = FB.lyingWeatherText(s, pid);
    const certain = list.every(function (entry) { return entry.accuracy >= 1; });
    const keeper = FB.weatherKeeper(s), ability = FB.skillName(FBDATA.weatherRules.forecastSkill);
    return list.map(function (entry) {
      return '<div><b>' + esc(FB.dayWeatherOutlookText(s, entry)) + '</b></div><div data-weather-outlook-effects="' +
        entry.step + '">' + esc(FB.dayWeatherKindEffectsText(s, entry.kind) ||
          FB.T('no effect on march, supply or battle')) + '</div>';
    }).join('') + (ground ? '<div class="hint" data-weather-outlook-ground>' + esc(ground) + '</div>' : '') +
      '<div class="hint" data-weather-outlook-keeper>' + esc(certain
      ? FB.T('No other weather is possible here on these days, so the outlook is certain.')
      : keeper.source === 'council'
        ? FB.T('Your council’s treasurer reads the signs of the weather ({ability} {skill}). The higher that skill, the more often the outlook is right.', {
          ability:ability, skill:keeper.skill })
        : keeper.source === 'household'
          ? FB.T('Your household steward reads the signs of the weather ({ability} {skill}). The higher that skill, the more often the outlook is right.', {
            ability:ability, skill:keeper.skill })
          : FB.T('No one keeps your stores, so the outlook is a rough guess. A skilled steward would be right more often.')) +
      '</div>';
  }

  /* The county's weather today, in the next days and this season and next
     season's forecast, plain text (js/weather.js). Nothing for a county whose
     zone has no weather. The row of the next days stays, hidden, while they
     have no weather of the day, so a live tick can fill it. */
  function countyWeatherRows(s, pid) {
    const today = FB.dayWeatherText ? FB.dayWeatherText(s, pid) : '';
    const outlook = FB.dayWeatherOutlook ? FB.dayWeatherOutlook(s, pid) : [];
    const weather = FB.weatherText ? FB.weatherText(s, pid) : '';
    const forecast = FB.weatherForecastText ? FB.weatherForecastText(s, pid) : '';
    const next = forecast && FB.weatherForecast ? FB.weatherForecast(s, pid) : null;
    return (today ? weatherRow('Weather today', pid, 'today',
      '<span class="land-weather-sign" data-weather-sign="' + esc(dayWeatherSign(s, pid)) + '"></span>' +
      '<span data-county-today="' + esc(pid) + '">' + esc(today) + '</span>', todayDetailsHtml(s, pid, today)) : '') +
      (weather || outlook.length ? weatherRow('Next days', pid, 'outlook',
      '<span data-county-outlook="' + esc(pid) + '">' + outlookLinesHtml(s, outlook) + '</span>',
      outlookDetailsHtml(s, pid, outlook), !outlook.length) : '') +
      (weather ? weatherRow('Weather this season', pid, 'weather',
      '<span data-county-weather="' + esc(pid) + '">' + esc(weather) + '</span>',
      weatherDetailsHtml(s, FB.weatherAt(s, pid), s.date.season, 'weather', pid)) : '') +
      (forecast ? weatherRow('Forecast', pid, 'forecast',
        '<span data-county-forecast="' + esc(pid) + '">' + esc(forecast) + '</span>' +
        (next ? ' <span data-county-forecast-confidence="' + esc(pid) + '">' + esc(FB.T('{percent}% chance', {
          percent:Math.round(next.accuracy * 100)
        })) + '</span>' : ''),
        next ? weatherDetailsHtml(s, next.kind, next.season, 'forecast', pid, next) : '') : '');
  }

  /* One weather row with its effects behind the shared Details disclosure
     (a hover tooltip on roomy layouts, the ? toggle elsewhere). */
  function weatherRow(label, pid, which, valueHtml, detailsHtml, hidden) {
    const id = 'county-' + which + '-details-' + String(pid).replace(/[^A-Za-z0-9_-]/g, '_');
    return '<div class="settcard land-weather-card' + (hidden ? ' hidden' : '') +
      '" data-county-' + which + '-card="' + esc(pid) + '">' +
      '<div class="land-weather-row">' + landKv(label, valueHtml) +
      '<span class="settcard-actions"><button type="button" class="btn small settcard-info" ' +
      'aria-expanded="false" aria-controls="' + esc(id) + '" title="' + esc(FB.T('Details')) +
      '" aria-label="' + esc(FB.T('Details')) + '">?</button></span></div>' +
      '<div class="settcard-details hidden" id="' + esc(id) + '" data-county-' + which + '-details="' +
      esc(pid) + '">' + detailsHtml + '</div></div>';
  }

  /* What today's weather does in a county, under its name (text), for example
     "Rain" over "march speed -29%, Archers in battle -10%". */
  function todayDetailsHtml(s, pid, text) {
    return '<div><b>' + esc(text) + '</b></div><div data-county-today-effects="' + esc(pid) + '">' +
      esc(FB.dayWeatherEffectsText(s, pid) || FB.T('no effect on march, supply or battle')) + '</div>';
  }

  /* What a usual season of a weather kind does in a county, for example
     "Autumn: Wet" over "march speed -22%, harvest -15%", and for the forecast who
     keeps the stores and how often the forecast is right. */
  function weatherDetailsHtml(s, kindId, season, which, pid, forecast) {
    const place = { zone:FB.climateZoneOf(pid), season:season };
    const effects = FB.weatherEffectsText ? FB.weatherEffectsText(s, kindId, place) : '';
    const local = FB.seasonKindAt(pid, season);
    let h = '<div><b>' + esc(FB.T('{season}: {weather}', {
      season:local ? FB.seasonKindName(s, local) : FB.seasonName(season),
      weather:FB.weatherKindName(s, kindId)
    })) + '</b></div><div data-county-' + which + '-effects="' + esc(pid) + '">' +
      esc(effects || FB.T('no effect on march, harvest or supply')) + '</div>';
    if (effects && FB.weatherEffectsVary(kindId, place)) {
      h += '<div class="hint" data-county-' + which + '-average="' + esc(pid) + '">' + esc(FB.T(
        'March, supply and battle figures are averages over the season; the weather of each day decides.')) + '</div>';
    }
    if (forecast && forecast.accuracy >= 1) {
      h += '<div class="hint" data-county-forecast-keeper="' + esc(pid) + '">' + esc(FB.T(
        'Only one kind of weather is possible here that season, so the forecast is certain.')) + '</div>';
    } else if (forecast) {
      const keeper = FB.weatherKeeper(s), ability = FB.skillName(FBDATA.weatherRules.forecastSkill);
      h += '<div class="hint" data-county-forecast-keeper="' + esc(pid) + '">' +
        esc(keeper.source === 'council'
          ? FB.T('Your council’s treasurer keeps the stores ({ability} {skill}). The forecast is right about {percent}% of the time.', {
            ability:ability, skill:keeper.skill, percent:Math.round(forecast.accuracy * 100) })
          : keeper.source === 'household'
            ? FB.T('Your household steward keeps the stores ({ability} {skill}). The forecast is right about {percent}% of the time.', {
              ability:ability, skill:keeper.skill, percent:Math.round(forecast.accuracy * 100) })
            : FB.T('No one keeps your stores, so the forecast is a rough guess, right about {percent}% of the time.', {
              percent:Math.round(forecast.accuracy * 100) })) + '</div>';
    }
    return h;
  }

  /* The names a county has had, newest first. Nothing for a county that never
     changed its name, so no label stands alone. */
  function countyFormerNamesRow(s, pid) {
    const names = FB.placeNames && FB.placeNames.former ? FB.placeNames.former(s, pid) : [];
    if (!names.length) return '';
    return '<div class="kv land-kv land-kv-detail" data-county-former-names="' + esc(pid) + '"><span>' +
      esc(FB.T('Former names')) + '</span><b>' + esc(names.join(', ')) + '</b></div>';
  }

  /* The family's animals, shown on the home county for a household that
     keeps herds or still owns animals. The rules for losses are written out
     with the numbers of this county. */
  function herdSection(s, pid) {
    const H = FB.riseHerds;
    if (pid !== s.player.provinceId) return '';
    const terms = H.terms(s), total = H.total(s);
    if (!terms && !total) return '';
    const ids = Object.keys(FBDATA.herdKinds).filter(function (id) {
      return H.count(s, id) || !!terms && terms.kinds.indexOf(id) >= 0;
    });
    function line(label, value) {
      return '<div class="kv land-kv"><span>' + esc(label) + '</span><b>' + esc(value) + '</b></div>';
    }
    function hint(text) { return '<div class="hint">' + esc(text) + '</div>'; }
    function shares(of) {
      return ids.map(function (id) {
        return FB.T('{animal} {percent}%', {
          animal:H.name(id), percent:Math.round(of(FBDATA.herdKinds[id]) * 100)
        });
      }).join(', ');
    }
    let h = '<section class="land-section" data-family-herds><h3 class="land-section-title">' +
      esc(FB.T('Family herds')) + '</h3>';
    for (const id of ids) {
      const count = H.count(s, id);
      h += line(FBDATA.herdKinds[id].icon + ' ' + H.name(id), FB.T('{count} · +{money:gold}/season', {
        count:count, gold:Math.round(H.incomeOf(s, id, count) * 10) / 10
      }));
    }
    if (terms) h += line(FB.T('Herd size'), FB.T('{used} of {capacity}', { used:total, capacity:terms.cap }));
    for (const peril of H.perils(s)) {
      const params = {
        chance:Math.round(peril.chance * 100),
        season:peril.seasonKinds.map(function (kind) { return FB.seasonKindName(s, kind); }).join(', '),
        losses:shares(function (def) { return H.lossShare(def, peril.id); })
      };
      h += hint(peril.cold
        ? FB.T('Hard winter: {chance}% chance each season of this kind here: {season}. It kills {losses}.', params)
        : FB.T('Drought: {chance}% chance each season of this kind here: {season}. It kills {losses}.', params));
    }
    h += hint(FB.T('Raiders in this county drive off {losses}. All losses are rounded up to whole animals.', {
      losses:shares(function (def) { return def.raidLoss; })
    }));
    if (terms) {
      h += hint(FB.T('Young born at the next birth season: {count}. A single animal of its kind has none.', {
        count:H.births(s).reduce(function (sum, row) { return sum + row.count; }, 0)
      }));
      h += hint(FB.T('Herds need no land. They move with your household and pass to your heirs.'));
      if (H.replacesPlots(s)) h += hint(FB.T(
        'Your household keeps herds instead of buying land plots. Plots you already own stay yours.'));
    } else {
      h += hint(FB.T('Your household does not live by herding now. The animals stay yours and still earn, but they have no young and you cannot buy more.'));
    }
    return h + '<button type="button" class="btn small" id="btn-family-herds">' +
      esc(FB.T('Buy or sell animals')) + '</button></section>';
  }

  function countyCommunityAxisGroups(s, communities, kind, dominantId) {
    const field = kind === 'faith' ? 'religion' : 'culture';
    const counts = Object.create(null);
    let total = 0;
    for (let i = 0; i < communities.length; i++) {
      const community = communities[i];
      counts[community[field]] = (counts[community[field]] || 0) +
        community.count;
      total += community.count;
    }
    return Object.keys(counts).map(function (id) {
      return { id:id, count:counts[id], total:total };
    }).sort(function (a, b) {
      if (a.id === dominantId && b.id !== dominantId) return -1;
      if (b.id === dominantId && a.id !== dominantId) return 1;
      if (a.count !== b.count) return b.count - a.count;
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
  }

  function countyCommunityAxisRow(s, kind, group, dominantId) {
    const definition = kind === 'faith'
      ? FB.religionOf(group.id, s) : FB.cultureOf(group.id, s);
    const name = kind === 'faith'
      ? religionName(s, group.id) : cultureName(s, group.id);
    const icon = kind === 'faith' && definition && definition.icon
      ? definition.icon + ' ' : '';
    const percent = group.total > 0
      ? Math.round(group.count / group.total * 100) : 0;
    return '<div class="community-share-row" data-community-id="' +
      esc(group.id) + '"><span>' + esc(icon + name) +
      (group.id === dominantId
        ? ' <small>' + esc(FB.T('dominant')) + '</small>' : '') +
      '</span><b>' + esc(FB.T('{count} people · {percent}%', {
        count:group.count.toLocaleString(), percent:percent
      })) + '</b></div>';
  }

  function countyCommunityAxisHtml(s, communities, kind, dominantId) {
    const groups = countyCommunityAxisGroups(
      s, communities, kind, dominantId);
    const visible = mobileLayoutNow() ? 2 : groups.length;
    let rows = '';
    for (let i = 0; i < Math.min(visible, groups.length); i++) {
      rows += countyCommunityAxisRow(s, kind, groups[i], dominantId);
    }
    if (visible < groups.length) {
      let more = '';
      for (let i = visible; i < groups.length; i++) {
        more += countyCommunityAxisRow(s, kind, groups[i], dominantId);
      }
      rows += '<details class="community-share-more"><summary>' + esc(FB.T(
        '{count} smaller communities', { count:groups.length - visible })) +
        '</summary>' + more + '</details>';
    }
    return '<div class="community-axis-card" data-community-axis="' +
      kind + '"><h4>' + esc(FB.T(kind === 'faith' ? 'Faith' : 'Culture')) +
      '</h4>' + rows + '</div>';
  }

  function countyProjectTargetName(s, kind, targetId) {
    return kind === 'faith'
      ? religionName(s, targetId) : cultureName(s, targetId);
  }

  function countyProjectPolicyText(s, policyId) {
    const policy = FBDATA.countyCommunityPolicies &&
      FBDATA.countyCommunityPolicies[policyId];
    return policy ? dt(s, 'countyCommunityPolicy', policyId,
      policy, 'label') : policyId;
  }

  function countyCommunityProjectCardHtml(s, pid, kind, canControl) {
    const project = FB.countyCommunityProject
      ? FB.countyCommunityProject(s, pid, kind) : null;
    if (!project && !canControl) return '';
    const status = project && FB.countyCommunityProjectStatus
      ? FB.countyCommunityProjectStatus(s, pid, kind) : null;
    const title = kind === 'faith'
      ? FB.T('Faith conversion project') : FB.T('Cultural assimilation project');
    let h = '<article class="community-project-card" data-community-project="' +
      kind + '"><h4>' + esc(title) + '</h4>';
    if (project) {
      const target = countyProjectTargetName(s, kind, project.target);
      const policy = FBDATA.countyCommunityPolicies &&
        FBDATA.countyCommunityPolicies[project.policy];
      const direction = status && status.control
        ? FB.T('Toward {target} · about {count} people per year at present', {
          target:target, count:Math.round(status.potential)
        })
        : FB.T('Paused · the project sponsor no longer controls this county');
      h += '<div class="community-project-target"><b>' + esc(target) +
        '</b><span>' + esc(countyProjectPolicyText(s, project.policy)) +
        '</span></div>' +
        '<p>' + esc(direction) + '</p>' +
        '<div class="community-project-facts"><span>' + esc(FB.T(
          'Last annual transfer: {count}', {
            count:(project.lastTransfer || 0).toLocaleString()
          })) + '</span><span>' + esc(FB.T('Resistance: {percent}%', {
          percent:Math.round((status ? status.resistance :
            project.resistance || 0) * 100)
        })) + '</span></div>' +
        (policy ? '<p>' + esc(dt(s, 'countyCommunityPolicy',
          project.policy, policy, 'desc')) + '</p>' : '') +
        '<p class="community-project-consequence">' +
          esc(countyProjectPolicyEffectText(s, project.policy) + ' · ' +
            FB.T('No immediate Standing or relationship change.')) + '</p>';
    } else {
      h += '<p>' + esc(FB.T('No project is active in this county.')) + '</p>';
    }
    if (canControl) {
      h += '<div class="community-project-actions"><button type="button" ' +
        'class="btn small community-project-control" data-community-kind="' +
        kind + '" data-community-pid="' + esc(pid) + '">' +
        esc(project ? FB.T('Change project…') : FB.T('Start project…')) +
        '</button>' + (project
          ? '<button type="button" class="btn small community-project-stop" ' +
            'data-community-kind="' + kind + '" data-community-pid="' +
            esc(pid) + '">' + esc(FB.T('Stop project')) + '</button>' : '') +
        '</div>';
    }
    return h + '</article>';
  }

  function landMarketCard(s, pid) {
    let goodId = FB.map.marketGood || 'provisions';
    if (!FBDATA.marketGoods || !FBDATA.marketGoods[goodId]) goodId = 'provisions';
    const good = FBDATA.marketGoods && FBDATA.marketGoods[goodId];
    const market = good && FB.marketCounty ? FB.marketCounty(s, pid) : null;
    const row = market && market.goods && market.goods[goodId];
    if (!good || !row) return '';
    const price = Math.round((Number(row.price) || 1) * 100) / 100;
    const band = price >= 1.08 ? 'dear' : price <= 0.95 ? 'cheap' : 'steady';
    const symbol = band === 'dear' ? '▲' : band === 'cheap' ? '▼' : '●';
    const bandLabel = band === 'dear' ? FB.T('dear') :
      band === 'cheap' ? FB.T('cheap') : FB.T('steady');
    return '<button type="button" class="land-market-card" id="county-market">' +
      '<span class="land-market-card-icon" aria-hidden="true">⚖</span>' +
      '<span class="land-market-card-copy"><b>' + esc(FB.T('County market')) +
      '</b><small>' + esc((good.icon || '') + ' ' +
        dt(s, 'marketGood', goodId, good, 'name')) + ' · ' +
      '<span class="market-price-' + band + '">' + symbol + ' ' +
        esc(bandLabel) + '</span> · ' + esc(String(price)) + '×</small></span>' +
      '<span class="land-market-card-open" aria-hidden="true">›</span></button>';
  }

  function landDemusterStatus(s, host) {
    if (!host || host.realm !== 'player' || s.armies.indexOf(host) < 0) return null;
    if (FB.playerGreatHolyWarHostActive && FB.playerGreatHolyWarHostActive(s)) {
      return { ok:false, reason:FB.T('This host is bound by its holy-war vow.') };
    }
    if (!s.player.war) return { ok:false, reason:FB.T('De-muster requires an ordinary war.') };
    if (FB.playerHost(s) !== host) return {
      ok:false, reason:FB.T('Select the primary host to de-muster. Merge this detachment first to send both home.')
    };
    const preview = FB.demusterPreview(s);
    if (!preview) return null;
    const configured = FBDATA.balance.armyRearmDays;
    return { ok:true, reason:FB.T(
      'Send this host home: {men} men return to the rolls ({pct}%). Hired and allied troops leave. Next muster in {days} days. Takes 1 day.', {
        men:preview.men, pct:Math.round(preview.frac * 100),
        days:configured === undefined ? 60 : configured
      }) };
  }

  /* The route of a host the player commands to the selected county, or to
     the goal it already marches on: the whole march in days and the days
     the season's usual weather adds to it (FB.armyRoutePreview). Empty
     without a route. */
  function hostRouteRow(s, selA, playerControlsHost) {
    if (!playerControlsHost || !FB.armyRoutePreview) return null;
    const selected = FB.map && FB.map.selected;
    const dest = selected && selected !== selA.at ? selected : selA.goal;
    const target = dest && FB.world.byId[dest];
    if (!target || target.wasteland) return null;
    const plan = FB.armyRoutePreview(s, selA, dest);
    if (!plan || !plan.ok || plan.halt || !plan.path || !plan.path.length) return null;
    const weatherDays = Number(plan.weatherDays) || 0;
    const text = weatherDays > 0
      ? FB.T('{place}: about {days} days, {weather} of them added by the weather', {
        place:target.name, days:plan.totalDays, weather:weatherDays })
      : FB.T('{place}: about {days} days', { place:target.name, days:plan.totalDays });
    return { dest:dest, plan:plan, weatherDays:weatherDays, text:text };
  }

  /* Today's weather, shown only while it slows the host or raises its supply
     use. The row stays in the card, hidden, so a live tick can fill it. */
  function hostWeatherText(s, host) {
    return host && FB.armyWeatherText ? FB.armyWeatherText(s, host) : '';
  }
  function hostWeatherRow(s, host) {
    const text = hostWeatherText(s, host);
    return '<div class="kv land-kv' + (text ? '' : ' hidden') + '" data-host-weather="' + esc(String(host.id)) +
      '"><span>' + esc(FB.T('Weather today')) + '</span><b>' + esc(text) + '</b></div>';
  }

  /* The outlook on the next days where a host stands and in the next county on
     its road, two lines each. The key says what the rows were made for: a live
     tick makes them again only when the host or the step of the day moved on. */
  function hostOutlookPlaces(host) {
    const next = host.path && host.path.length ? host.path[0] : null;
    return next && next !== host.at ? [host.at, next] : [host.at];
  }
  function hostOutlookKey(s, host) {
    return host ? hostOutlookPlaces(host).concat(FB.dayWeatherStep(s.date)).join('/') : '';
  }
  function hostOutlookHtml(s, host) {
    if (!host || !FB.dayWeatherOutlook) return '';
    return hostOutlookPlaces(host).map(function (pid) {
      const list = FB.dayWeatherOutlook(s, pid), place = FB.world.byId[pid];
      if (!list.length || !place) return '';
      return '<div class="kv land-kv" data-host-outlook-place="' + esc(pid) + '"><span>' +
        esc(FB.T('Next days in {place}', { place:place.name })) + '</span><b>' + outlookLinesHtml(s, list) + '</b></div>';
    }).join('');
  }
  function hostOutlookRows(s, host) {
    return '<div class="host-outlook" data-host-outlook="' + esc(String(host.id)) + '" data-outlook-key="' +
      esc(hostOutlookKey(s, host)) + '">' + hostOutlookHtml(s, host) + '</div>';
  }

  function renderWarCard(s, selA, pr) {
    if (!selA) return '';
    const isPlayerHost = selA.realm === 'player';
    const playerControlsHost = isPlayerHost ||
      !!(FB.playerControlsHost && FB.playerControlsHost(s, selA));
    const hostRealm = (s.realms && s.realms[selA.realm]) ? s.realms[selA.realm].name : selA.realm;
    const cardTitle = isPlayerHost
      ? FB.T('War & Host — {men}', { men: menText(s, selA.men) })
      : FB.T('{realm} Host — {men}', { realm: hostRealm, men: menText(s, selA.men) });

    const route = hostRouteRow(s, selA, playerControlsHost);
    const selPr = FB.world.byId[selA.at];
    const nextPid = selA.path && selA.path.length ? selA.path[0] : null;
    const nextPr = nextPid && FB.world.byId[nextPid];
    let hostStatusText;
    if (nextPr && selA.moveLeft > 0) {
      const daysLeft = FB.armyLegDaysLeft(s, selA);
      hostStatusText = FB.waterCrossing && FB.waterCrossing(selA.at, nextPid)
        ? FB.T('⚓ Preparing the crossing to {next} — {days} days remaining', {
          next:nextPr.name, days:daysLeft
        })
        : FB.T('🚩 Marching to {next} — {days}d remaining', { next: nextPr.name, days: daysLeft });
    } else if (selA.holdManual) {
      hostStatusText = FB.T('🚩 Holding at {place}', { place: selPr ? selPr.name : '?' });
    } else {
      hostStatusText = playerControlsHost
        ? FB.T('🚩 Ready at {place}', { place: selPr ? selPr.name : '?' })
        : FB.T('🚩 Stationed at {place}', { place: selPr ? selPr.name : '?' });
    }

    const parts = (selA.units && FB.unitClassParts) ? FB.unitClassParts(s, selA.units) : [];
    let troopSummary = parts.length ? parts.join(' · ') : menText(s, selA.men);
    if (selA.allied && selA.allied.men) {
      const ar = s.realms[selA.allied.ally];
      troopSummary += ' · ' + FB.T('+{men} allied', { men: menText(s, selA.allied.men) });
    }

    const selectedHostUpkeep = (isPlayerHost && FB.playerHostUpkeepParts)
      ? FB.playerHostUpkeepParts(s) : null;
    const supplyInfo = FB.hostSupplyStatus ? FB.hostSupplyStatus(s, selA) : null;
    const supplyStatus = supplyInfo
      ? (supplyInfo.status === 'starving' ? FB.T('Starving') : (supplyInfo.status === 'low' ? FB.T('Low') : FB.T('Good')))
      : FB.T('Good');
    const supplyPct = supplyInfo ? Math.round(supplyInfo.supply) : 100;
    let supplyUpkeepLine = FB.T('🥖 {status} ({pct}%)', { status: supplyStatus, pct: supplyPct });
    if (selectedHostUpkeep) {
      supplyUpkeepLine += ' · ' + FB.T('💰 {money:amount}/season', { amount: SH.financeAmount(selectedHostUpkeep.total) });
    }

    const isPlayerWar = isPlayerHost && s.player.war && FB.warFeedback;
    const fieldFeedback = isPlayerWar ? FB.warFeedback(s) : null;
    let warLossSummary = '';
    if (fieldFeedback) {
      const won = fieldFeedback.battlesWon || 0;
      const lost = fieldFeedback.battlesLost || 0;
      const menLost = fieldFeedback.totalLosses || 0;
      warLossSummary = FB.T('🏆 {won}W · {lost}L · 💀 {losses} lost', {
        won: won, lost: lost, losses: menText(s, menLost)
      });
    }

    // Build the detailed breakdown for tooltips (Desktop hover & Mobile disclosure)
    let detailsHtml = '';

    // 1. Detailed Unit Class breakdown
    if (selA.units && FB.unitClassBattleStats && FB.unitClassIds) {
      detailsHtml += '<div class="land-section-title">' + esc(FB.T('Troop Composition & Battle Quality')) + '</div>';
      for (const classId of FB.unitClassIds()) {
        const classCount = Math.max(0, Math.round(Number(selA.units[classId]) || 0));
        if (!classCount) continue;
        const classDef = (FBDATA.unitClasses || {})[classId];
        if (!classDef) continue;
        const className = FB.dataText(s, null, 'unitClass', classId, classDef, 'name', {});
        const classStats = FB.unitClassBattleStats(classId);
        let classLine = FB.T(
          '{icon} {unit} ×{count} — attack {attack}, defense {defense}', {
            icon: classDef.icon || '', unit: className, count: classCount,
            attack: Math.round(classStats.attack * 1000) / 1000,
            defense: Math.round(classStats.defense * 1000) / 1000
          });
        if (classStats.upkeepPer100) {
          classLine += FB.T(', upkeep {upkeep} per 100', { upkeep: Math.round(classStats.upkeepPer100 * 1000) / 1000 });
        }
        if (classStats.counters.length) {
          const counterNames = [];
          for (const counter of classStats.counters) {
            const counterDef = (FBDATA.unitClasses || {})[counter.id];
            counterNames.push(counterDef
              ? FB.dataText(s, null, 'unitClass', counter.id, counterDef, 'name', {})
              : counter.id);
          }
          classLine += FB.T('; strong against {counters}', { counters: counterNames.join(', ') });
        }
        detailsHtml += '<div>' + esc(classLine) + '</div>';
      }
    }

    // 2. Replacements & Cohort Reserves (player host only)
    if (isPlayerHost && FB.cohortStatus) {
      const cohort = FB.cohortStatus(s, 'player');
      for (const classId of FB.unitClassIds ? FB.unitClassIds() : []) {
        const cohortClass = cohort.classes[classId];
        if (!cohortClass) continue;
        const classDef = (FBDATA.unitClasses || {})[classId];
        const className = classDef
          ? FB.dataText(s, null, 'unitClass', classId, classDef, 'name', {})
          : classId;
        if (cohortClass.pending) {
          const premium = selectedHostUpkeep &&
            selectedHostUpkeep.reinforceByClass &&
            selectedHostUpkeep.reinforceByClass[classId];
          detailsHtml += '<div style="margin-top:4px">🛠 ' + esc(FB.T(
            'Replacing {count} {unit} — ready in {days} days, costing {money:amount} a season.', {
              count: cohortClass.pending, unit: className,
              days: cohortClass.daysLeft,
              amount: SH.financeAmount(premium || 0)
            })) + '</div>';
        }
        if (cohortClass.ready) {
          detailsHtml += '<div style="margin-top:4px">🛡 ' + esc(FB.T(
            '{count} drilled {unit} stand ready — they join a resting host or the next muster.', {
              count: cohortClass.ready, unit: className
            })) + '</div>';
        }
      }
    }

    // 3. Logistics & Supply details
    if (selectedHostUpkeep || supplyInfo) {
      detailsHtml += '<div class="land-section-title" style="margin-top:8px">' + esc(FB.T('Logistics & Supply')) + '</div>';
      if (supplyInfo) {
        if (supplyInfo.status === 'starving') {
          detailsHtml += '<div>🥀 ' + esc(FB.T('Starving — hunger thins the host daily.')) + '</div>';
        } else if (supplyInfo.daysToAttrition !== null) {
          detailsHtml += '<div>🥖 ' + esc(FB.T('Supply at {pct}% — about {days} days before hunger bites.', {
            pct: Math.round(supplyInfo.supply), days: supplyInfo.daysToAttrition
          })) + '</div>';
        } else {
          detailsHtml += '<div>🥖 ' + esc(FB.T('Supply at {pct}% — local provisioning covers consumption.', {
            pct: Math.round(supplyInfo.supply)
          })) + '</div>';
        }
      }
      if (selectedHostUpkeep) {
        detailsHtml += '<div>💰 ' + esc(FB.T('Total seasonal logistics: {money:amount}', {
          amount: SH.financeAmount(selectedHostUpkeep.total)
        })) + '</div>';
        if (selectedHostUpkeep.reinforcement) {
          detailsHtml += '<div>' + esc(FB.T('…of which replacement drilling: {money:amount}', {
            amount: SH.financeAmount(selectedHostUpkeep.reinforcement)
          })) + '</div>';
        }
        if (selectedHostUpkeep.campaignModifier) {
          detailsHtml += '<div>' + esc(FB.T('Campaign supply adjustment: {money:amount}', {
            amount: SH.financeAmount(selectedHostUpkeep.campaignModifier)
          })) + '</div>';
        }
      }
    }

    // 4. Battle & Campaign Losses details
    if (fieldFeedback) {
      detailsHtml += '<div class="land-section-title" style="margin-top:8px">' + esc(FB.T('Battle & Campaign Record')) + '</div>';
      detailsHtml += '<div>' + esc(FB.warBattleRecordText(s, fieldFeedback)) + '</div>';
      detailsHtml += '<div>' + esc(FB.warLossesText(s, fieldFeedback)) + '</div>';
      const fieldEffects = FB.warEffectsText(s, fieldFeedback);
      if (fieldEffects) {
        detailsHtml += '<div>' + esc(fieldEffects) + '</div>';
      }
    }

    if (route && route.weatherDays) {
      detailsHtml += '<div class="land-section-title" style="margin-top:8px">' + esc(FB.T('Route')) + '</div>' +
        '<div>' + esc(FB.T('The march days count the usual weather of this season in each county on the route. The days themselves may be better or worse, and a change of season on the way changes the later legs.')) + '</div>';
    }

    // Assemble the card
    let cardHtml = '<section class="land-section war-card settcard" id="land-war-card">' +
      '<div class="settcard-head"><b>⚔ ' + esc(cardTitle) + '</b>' +
      '<span class="settcard-actions">' +
      '<button type="button" class="btn small settcard-info" aria-expanded="false" aria-controls="war-card-details" title="' +
      esc(FB.T('Details')) + '" aria-label="' + esc(FB.T('Details')) + '">?</button>' +
      '</span></div>' +
      landKv('Status', esc(hostStatusText)) +
      (route ? landKv('Route', '<span data-host-route-preview="' + esc(route.dest) +
        '" data-route-days="' + route.plan.totalDays + '" data-route-weather-days="' +
        route.weatherDays + '">' + esc(route.text) + '</span>') : '') +
      hostWeatherRow(s, selA) +
      hostOutlookRows(s, selA) +
      landKv('Troops', esc(troopSummary), true) +
      landKv('Supply & Upkeep', esc(supplyUpkeepLine)) +
      '<div data-host-provision="' + esc(String(selA.id)) + '">' +
      (FB.armyProvisionText ? esc(FB.armyProvisionText(s, selA)) : '') + '</div>' +
      '<div data-host-starvation="' + esc(String(selA.id)) + '">' +
      esc(starvationText(s, selA)) + '</div>';

    if (warLossSummary) {
      cardHtml += landKv('Battle & Losses', esc(warLossSummary));
    }

    if (playerControlsHost && FB.hostCutOff && FB.hostCutOff(s, selA)) {
      cardHtml += '<div class="progressnote warnote">✂ ' + esc(FB.T(
        'Cut off — no road home. If this host shatters here it is destroyed outright.')) + '</div>';
    }

    cardHtml += '<div class="settcard-details hidden" id="war-card-details">' + detailsHtml + '</div>';

    // Realm-owned host decisions remain player-host only. A patron's host
    // under personal field command exposes only the shared manual halt.
    if (isPlayerHost) {
      const splitStatus = FB.splitHostStatus ? FB.splitHostStatus(s, selA) : null;
      if (splitStatus) {
        cardHtml += '<button type="button" class="actionbtn" id="btn-host-split"' +
          (splitStatus.ok ? '' : ' disabled') + '>' +
          esc(FB.T('➗ Split the host')) +
          '<span class="adesc">' + esc(splitStatus.ok
            ? FB.T('{men} men march under a second banner; supplies divide with them.', {
              men: menText(s, splitStatus.targetMen) })
            : splitStatus.reason) + '</span></button>';
      }
      const demusterStatus = landDemusterStatus(s, selA);
      if (demusterStatus) {
        cardHtml += '<button type="button" class="actionbtn" id="btn-host-demuster"' +
          (demusterStatus.ok ? '' : ' disabled') + '>' +
          esc(FB.T('🏳 De-muster the host')) +
          '<span class="adesc">' + esc(demusterStatus.reason) + '</span></button>';
      }
      const mergePartner = FB.mergeableHost ? FB.mergeableHost(s, selA) : null;
      if (mergePartner) {
        cardHtml += '<button type="button" class="actionbtn" id="btn-host-merge">' +
          esc(FB.T('⚔ Merge with the other host here')) +
          '<span class="adesc">' + esc(FB.T(
            'Join the {men} men of the second banner into this one.', {
              men: menText(s, mergePartner.men) })) + '</span></button>';
      }
    }
    if (playerControlsHost) {
      cardHtml += '<button type="button" class="actionbtn" id="btn-host-halt">' +
        esc(FB.T('🚩 Hold here')) +
        '<span class="adesc">' + esc(FB.T(
          'Cancel the march and stand fast; the automated stances leave a held host alone.')) +
        '</span></button>';
    }

    cardHtml += '</section>';
    return cardHtml;
  }

  function renderProv() {
    const s = FB.state;
    /* Map selection is the authoritative current county. `selectedProv` is
       retained for callers that select through this UI, but map controls and
       integrations may select directly through FB.map.select(). */
    const pid = (FB.map && FB.map.selected) || selectedProv || s.player.provinceId;
    const pr = FB.world.byId[pid];
    const box = $('tab-prov');
    if (!pr) { replacePanelMarkup('land', box, ''); return; }
    const playerRealm = s.realms && s.realms.player;
    const homeLabel = pid === s.player.provinceId
      ? (playerRealm && playerRealm.alive && playerRealm.capital === pid
        ? FB.T('⚑ (capital and home)') : FB.T('⚑ (home)'))
      : (playerRealm && playerRealm.alive && playerRealm.capital === pid
        ? FB.T('⚑ (capital)') : '');
    let h = '<div class="panelh">' + esc(pr.name) +
      (homeLabel ? ' ' + esc(homeLabel) : '') + '</div>';
    h += '<div data-war-siege="' + esc(pid) + '">' + siegeFeedbackHtml(s, pid) + '</div>';
    const selectedRealmId = !pr.wasteland && s.owner[pid];
    const selectedRealm = selectedRealmId && s.realms[selectedRealmId];
    const selA = FB.selectedArmy ? FB.selectedArmy(s) : null;
    const hostsHere = FB.armiesAt ? FB.armiesAt(s, pid) : [];
    const holyWarHere = s.greatHolyWar && ((FB.greatHolyWarCamp && FB.greatHolyWarCamp(s, selectedRealmId)) ||
      hostsHere.some(function (host) { return host.warId === 'holy'; }) ||
      (s.greatHolyWar.objectiveCounties || []).indexOf(pid) >= 0);
    if (holyWarHere && UI.holyWarCardHtml) {
      h += UI.holyWarCardHtml(s);
    } else if (selectedRealm && FB.isRealmAtWar(s, selectedRealmId)) {
      h += '<div class="progressnote warnote land-current-war">' +
        '⚔ ' + FB.warStatusLinkHtml(s, selectedRealmId) + '</div>';
    }
    const playerHostHere = hostsHere.find(function (a) {
      return a.realm === 'player' ||
        (FB.playerControlsHost && FB.playerControlsHost(s, a));
    });
    if (inspectedCountyHost && (inspectedCountyHost.state !== s || inspectedCountyHost.pid !== pid)) {
      inspectedCountyHost = null;
    }
    const inspectedHost = inspectedCountyHost && hostsHere.find(function (host) {
      return host.id === inspectedCountyHost.id && host.men > 0;
    });
    if (!inspectedHost) inspectedCountyHost = null;
    const hostToShow = inspectedHost || ((selA && (selA.at === pid || !hostsHere.length)) ?
      selA : (playerHostHere || hostsHere[0] || selA));
    if (hostsHere.length > 1) {
      const sortedHosts = hostsHere.slice().sort(function (a, b) {
        const ar = s.realms[a.realm], br = s.realms[b.realm];
        const byName = String(ar ? ar.name : a.realm).localeCompare(String(br ? br.name : b.realm));
        return (countyHostSort === 'size' ? (b.men - a.men) || byName : byName || (b.men - a.men)) ||
          String(a.id).localeCompare(String(b.id));
      });
      const sortLabel = countyHostSort === 'name'
        ? FB.T('Sorted A–Z. Change to largest first.')
        : FB.T('Sorted largest first. Change to A–Z.');
      const combined = {};
      let total = 0;
      for (const host of hostsHere) {
        total += Math.max(0, Number(host.men) || 0);
        for (const id in host.units || {}) combined[id] = (combined[id] || 0) +
          Math.max(0, Number(host.units[id]) || 0);
      }
      h += '<div class="progressnote" id="county-host-summary"><b>' + esc(FB.T(
        '{count} hosts at {place} — {men}', { count:hostsHere.length, place:pr.name,
          men:menText(s, total) })) + '</b><div>' +
        esc(FB.unitClassParts ? FB.unitClassParts(s, combined).join(' · ') : '') +
        '</div><div class="county-host-controls"><select id="county-host-picker" aria-label="' + esc(FB.T('Inspect individual host')) +
        '"><option value="" disabled' + (!inspectedHost ? ' selected' : '') + '>' +
        esc(FB.T('Inspect individual host')) + '</option>' + sortedHosts.map(function (host) {
          const realm = s.realms[host.realm];
          return '<option value="' + esc(host.id) + '"' +
            (inspectedHost && host.id === inspectedHost.id ? ' selected' : '') + '>' +
            esc(FB.T('{realm} — {men}', { realm:realm ? realm.name : host.realm,
              men:menText(s, host.men) })) + '</option>';
        }).join('') + '</select><button type="button" class="btn small" id="county-host-sort" ' +
        'data-sort="' + countyHostSort + '" title="' + esc(sortLabel) + '" aria-label="' + esc(sortLabel) +
        '"><span aria-hidden="true">' + (countyHostSort === 'name' ? 'A↓' : '9↓') + '</span></button></div></div>';
    }
    if (hostToShow) {
      h += renderWarCard(s, hostToShow, pr);
    }
    h += herdSection(s, pid);
    if (pr.wasteland) {
      h += '<div class="cmeta">' + esc(FB.T('Trackless {terrain}. No lord rules here — it feeds no {term:duchy} or crown.',
        { terrain: terrainName(pr.terrain) })) + '</div>';
    } else {
      const rid = s.owner[pid];
      const realm = s.realms[rid];
      const communities = FB.countyCommunities
        ? FB.countyCommunities(s, pid) : FB.provinceCommunities(pr);
      const countyCulture = FB.countyCulture
        ? FB.countyCulture(s, pid) : pr.culture;
      const countyReligion = FB.countyReligion
        ? FB.countyReligion(s, pid) : pr.religion;
      const B = FBDATA.balance || {};
      const myRealm = rid === 'player';
      const playerCharacter = s.chars && s.chars[s.player.charId];
      const canControlCommunityProjects = !s.player.dead && playerCharacter &&
        !playerCharacter.dead && FB.station.rulesRealm(s.player, s) &&
        FB.playerDirectlyHoldsCounty &&
        FB.playerDirectlyHoldsCounty(s, pid);
      const realmHostDisplay = realmHostText(s, rid);
      const ownHostDisplay = !myRealm && FB.station.isLanded(s.player, s)
        ? realmHostText(s, 'player') : null;
      // the feudal ladder: who holds this county directly, and above them whom
      const holdId = (s.holder && s.holder[pid]) || rid;
      let chain;
      if (holdId === 'player') chain = ['player'].concat(s.player.liege ? FB.liegeChain(s, s.player.liege) : []);
      else chain = FB.liegeChain(s, holdId);
      h += '<section class="land-section"><h3 class="land-section-title">' +
        esc(FB.T('Realm')) + '</h3>';
      h += landKv('County', esc(pr.name));
      for (const cid of chain) {
        if (cid === 'player') {
          h += '<div class="kv land-kv"><span>' + esc(FB.styledTitle(s)) + '</span><b>' +
            esc(FB.T('You — held in your own hand')) + '</b></div>';
          continue;
        }
        const cr = s.realms[cid];
        if (!cr) continue;
        let mark = '';
        if (cid === s.player.liege) mark = FB.T(' — your {term:liege}');
        else if (cr.liege === 'player') mark = FB.T(' — your {term:vassal}');
        h += '<div class="kv land-kv"><span>' + esc(FB.T('{title} {name}', {
          title: FB.realmRankTitle(s, cr), name: cr.ruler.name
        })) +
          '</span><b><button class="linklike" data-liege="' + esc(cid) + '">' +
          esc(cr.name) + '</button>' + esc(mark) + '</b></div>';
      }
      const dj = FB.dejureOf(pid);
      if (dj.duchy) {
        const parts = [FBDATA.duchies[dj.duchy].name];
        if (dj.kingdom) parts.push(FBDATA.kingdoms[dj.kingdom].name);
        if (dj.empire) parts.push(FBDATA.empires[dj.empire].name);
        h += landKv('De jure (rightful {term:liege})', esc(parts.join(' › ')), true);
        if (s.player.provs && s.player.provs.length) h += dejureNotes(s, dj);
      } else {
        h += landKv('Title hierarchy', esc(FB.T('None - customary rights apply.')), true);
      }
      const sovereignHtml = realm
        ? '<button class="linklike" data-liege="' + esc(rid) + '" title="' +
          esc(FB.T('See this realm’s ruler')) + '">' + esc(realm.name) + '</button>'
        : '';
      h +=
        (realm ? landKv('Sovereign', sovereignHtml) : '') +
        (realm ? landKv('Realm size',
          esc(countyCountText(s, FB.realmProvinces(s, rid).length))) : '') +
        (realm ? landKv('Realm host', realmHostDisplay) : '') +
        (ownHostDisplay ? landKv('Your available force', ownHostDisplay) : '') +
        (realm ? landKv('Defensive alliance', esc(allianceText(s, rid)), true) : '');
      if (realm && !myRealm && FB.isPlayerSovereign(s)) {
        const realmStanding = FB.standingOf(s, { kind:'realm', id:rid });
        h += landKv('Standing with this ruler', standingSpan(realmStanding));
        h += landKv('Foreign policy', esc(FB.isForeignPolicyTarget(s, rid)
          ? foreignPolicyStanceText(s, rid) : FB.T('Out of reach')), true);
      }
      let capitalOfRealm = null;
      for (const capRid in s.realms) {
        const capRealm = s.realms[capRid];
        // sovereign capitals only — matches the map's ★ marker; a vassal
        // single-county realm's capital is trivially itself
        if (capRealm.alive && !capRealm.liege && capRealm.capital === pid) {
          capitalOfRealm = capRealm;
          break;
        }
      }
      h += '</section><section class="land-section"><h3 class="land-section-title">' +
        esc(FB.T('County')) + '</h3>' +
        (capitalOfRealm ? landKv('Realm capital', esc(FB.T('★ {realm}', {
          realm: capitalOfRealm.name
        })), true) : '') +
        countyFormerNamesRow(s, pid) +
        landKv('Culture', esc(cultureName(s, countyCulture))) +
        landKv('Faith', faithDetailsLink(s, countyReligion)) +
        landKv('Popular support', '<span data-county-popular-support="' + esc(pid) + '">' +
          esc(signedNumber(FB.countyPopularSupport(s, pid))) + '</span>') +
        (FB.fiscalSupport && FB.fiscalSupport(s, pid) ? landKv('Fiscal hardship', esc(signedNumber(FB.fiscalSupport(s, pid)))) : '') +
        (FB.courtTravel.host(s) === pid ? landKv('Your court', '<span data-county-court>' + esc(FB.T(
          'It stays here. The county feeds it instead of paying tax.')) + '</span>', true) : '') +
        landKv('Tax and levy from support', esc(FB.T('{percent}% of the county base; other modifiers and rebellion also apply.', {
          percent:Math.round(FB.countySupportFactor(s, pid) * 100)
        }))) +
        landKv('Terrain', esc(terrainName(pr.terrain)) +
          (pr.coastal ? ', ' + esc(FB.T('coastal')) : '')) +
        countySeasonSection(s, pid) +
        landKv('Resources', '<span data-county-resources="' + esc(pid) + '">' +
          esc(FB.countyResourcesText(s, pid)) + '</span>') +
        landKv('County levy (gross)', '~' + esc(menText(s, Math.round(
          (s.dev[pid] || 1) * (FB.countyPopulationFactor ? FB.countyPopulationFactor(s, pid) : 1) * B.levyPerDev *
          (FB.modBonus ? Math.max(0, 1 + FB.modBonus(s, 'levy', pid)) : 1)))));
      const revolt = FB.countyRevoltStatus && FB.countyRevoltStatus(s, pid);
      if (revolt) h += landKv('Revolt', esc(revolt.phase === 'occupied'
        ? FB.T('Rebel occupation; no taxes or levies')
        : revolt.phase === 'armed' ? FB.T('Armed rebellion; siege {progress}/{required}', { progress:revolt.progress, required:revolt.required })
        : revolt.phase === 'warning' ? FB.T('Warning: {days} days remaining', { days:revolt.days })
        : FB.T('Commons resistance: {days} days remaining', { days:revolt.days })));
      const setts = FB.settlementsOf(s, pid);
      if (setts.length) {
        let direct = 0, baronies = 0, dues = 0, service = 0;
        for (let slot = 0; slot < setts.length; slot++) {
          const fiscal = FB.settlementFiscalProjection(s, pid, slot);
          if (!fiscal) continue;
          if (FB.settlementConstructionAuthority(s, pid, slot, fiscal.countyHolderId).direct) direct++;
          else { baronies++; dues += fiscal.amounts.dues;
            service += fiscal.amounts.levyDues + fiscal.amounts.specialistDues; }
        }
        h += landKv('County government', esc(FB.T('{direct} direct settlements, {baronies} baronies', {
          direct:direct, baronies:baronies
        }))) + landKv('Baronial contributions', esc(FB.T('{money:dues} / season and {troops} troops', {
          dues:dues, troops:Math.floor(service)
        })));

        // every settlement is a button: it opens that settlement's sheet
        // (UI.showSettlement) and centers the map on its parent county
        const own = FB.directSettlements(s).some(function (site) { return site.provinceId === pid; });
        h += '<div class="settblock land-settlements"><span>' +
          esc(FB.T('Settlements')) + '</span>' +
          '<div class="settlist">' + setts.map(function (st, si) {
            const fort = FB.fortAtSettlement
              ? FB.fortAtSettlement(s, pid, si, false) : null;
            const fortLabel = fort
              ? ' ◆' + (fort.level || fort.targetLevel || 1) +
                (fort.targetLevel ? '⚒' : '') : '';
            const label = (st.kind === 'city' ? '🏙' : st.kind === 'town' ? '🏘' : '🏡') +
              ' ' + esc(st.name) + fortLabel;
            const holder = FB.settlementHolder(s, pid, si);
            const holderName = holder && holder.kind === 'character' && s.chars[holder.id] &&
              !FB.settlementConstructionAuthority(s, pid, si, FB.settlementCountyHolder(s, pid)).direct
              ? FB.T('Barony of {baron}', { baron:FB.fullName(s.chars[holder.id]) }) : FB.T('Direct holding');
            return '<button type="button" class="linklike settlink" data-sett="' + si + '" title="' +
              esc(FB.T('See the buildings of {settlement}', { settlement: st.name })) + '"><span class="settlink-name">' + label + '</span><span class="adesc">' + esc(holderName) + '</span></button>';
          }).join('') + '</div></div>';
        /* Landmarks are public: anyone can see one standing or ruined here,
           and open its settlement, without the holder's other works. */
        const landmarks = countyLandmarkRecords(s, pid).filter(function (r) { return !!setts[r.s]; });
        if (landmarks.length) {
          h += '<div class="settblock land-landmarks"><span>' + esc(FB.T('Landmarks')) + '</span>' +
            '<div class="settlist">' + landmarks.map(function (r) {
              const def = FBDATA.buildings[r.id];
              const name = dt(s, 'building', r.id, def, 'name');
              const place = setts[r.s].name;
              return '<button type="button" class="linklike settlink" data-sett="' + r.s +
                '" data-land-landmark="' + esc(r.id) + '" title="' +
                esc(FB.T('See {building} in {settlement}', { building:name, settlement:place })) +
                '"><span class="settlink-name">' + def.icon + ' ' + esc(name) + '</span><span class="adesc">' +
                esc(r.ruined ? FB.T('In ruins in {settlement}', { settlement:place })
                  : FB.T('Standing in {settlement}', { settlement:place })) + '</span></button>';
            }).join('') + '</div></div>';
        }
        if (own) {
          h += '<div class="hint">' + esc(FB.T('Open a settlement to see its holder, income and construction rights.')) + '</div>';
        }
      }
      h += '</section><section class="land-section"><h3 class="land-section-title">' +
        esc(FB.T('Development')) + '</h3>' +
        landKv('Economic development',
          (s.dev[pid] || 1) + ' / ' + FB.devCap(s, pid)) +
        landKv('Settlement growth', esc(settlementDevelopmentText(s, pid)), true) +
        (realm && FB.techUiRelevant(s) ? landKv('Technological development',
          techDevelopmentScore(s, rid) + ' / 10') : '') +
        landMarketCard(s, pid) +
        '</section>';
      const pop = FB.countyPopulation ? FB.countyPopulation(s, pid) : 0;
      const popCap = FB.countyPopulationCapacity ? FB.countyPopulationCapacity(s, pid) : 0;
      const popRec = s.population && s.population.counties && s.population.counties[pid];
      const natDelta = popRec ? (popRec.natural || 0) : 0;
      const migDelta = popRec ? (popRec.migration || 0) : 0;
      const lossDelta = popRec ? (popRec.losses || 0) : 0;
      const netDelta = natDelta + migDelta + lossDelta;
      const netText = (netDelta > 0 ? '+' : '') + FB.minusSigns(netDelta.toLocaleString());
      const breakdownText = FB.T('{natural} natural, {migration} migration, {losses} losses', {
        natural: (natDelta >= 0 ? '+' : '') + natDelta.toLocaleString(),
        migration: (migDelta >= 0 ? '+' : '') + migDelta.toLocaleString(),
        losses: (lossDelta >= 0 ? '+' : '') + lossDelta.toLocaleString()
      });
      const communityChange = popRec && popRec.communityChange || {};
      const faithConverted = Math.max(0, Math.round(
        Number(communityChange.faithConverted) || 0));
      const cultureAssimilated = Math.max(0, Math.round(
        Number(communityChange.cultureAssimilated) || 0));
      const communityChangeText = FB.T(
        '{faith} changed faith · {culture} assimilated · {migration} net migration', {
          faith:faithConverted.toLocaleString(),
          culture:cultureAssimilated.toLocaleString(),
          migration:(migDelta >= 0 ? '+' : '') + migDelta.toLocaleString()
        });
      const projectCards = countyCommunityProjectCardHtml(
        s, pid, 'faith', canControlCommunityProjects) +
        countyCommunityProjectCardHtml(
          s, pid, 'culture', canControlCommunityProjects);

      h += '<section class="land-section"><h3 class="land-section-title">' +
        esc(FB.T('Population')) + '</h3>' +
        landKv('County population', esc(pop.toLocaleString())) +
        landKv('Carrying capacity', esc(popCap.toLocaleString())) +
        landKv('Annual change', esc(netText + ' (' + breakdownText + ')'), true) +
        '<div class="community-breakdowns" aria-label="' +
          esc(FB.T('County communities')) + '">' +
          countyCommunityAxisHtml(
            s, communities, 'culture', countyCulture) +
          countyCommunityAxisHtml(
            s, communities, 'faith', countyReligion) + '</div>' +
        '<p class="community-change-note">' + esc(FB.T(
          'Last annual community movement: {change}', {
            change:communityChangeText
          })) + '</p>' +
        (projectCards
          ? '<div class="community-projects">' + projectCards + '</div>' : '') +
        '</section>';
      const countyModifiers = FB.countyModifierRecords
        ? FB.countyModifierRecords(s, pid) : [];
      if (countyModifiers.length) {
        h += panelh('County modifiers') +
          '<div class="modifier-list">' +
          modifierChips(s, countyModifiers, 'county', pid) + '</div>';
      }
      const great = s.greatHolyWar;
      if (great && great.objectiveCounties &&
          great.objectiveCounties.indexOf(pid) >= 0) {
        const occupation = great.occupations && great.occupations[pid] || {};
        const requirement = FB.greatHolyWarSiegeRequirement
          ? FB.greatHolyWarSiegeRequirement(s, pid) : 1;
        const progress = Math.round(FB.clamp((occupation.progress || 0) /
          Math.max(1, requirement), 0, 1) * 100);
        const objectiveStatus = occupation.occupied
          ? FB.T('occupied by the attacking camp')
          : (occupation.progress
            ? FB.T('{percent}% siege progress for the {camp} camp', {
              percent:progress,
              camp:occupation.progressCamp === 'defenders'
                ? FB.T('defending') : FB.T('attacking')
            })
            : FB.T('not occupied'));
        const strongpoint = FB.fortSiegeStatus
          ? FB.fortSiegeStatus(s, pid, occupation, 0) : null;
        h += '<div class="progressnote warnote">' + esc(FB.T(
          '📯 Holy war objective · {status}', {
            status:objectiveStatus
          })) + (strongpoint && strongpoint.level
          ? '<br>' + esc(FB.T(
            '{fort} · {requirement} occupation days · {minimum} besiegers minimum · {attrition} seasonal casualties', {
              fort:strongpoint.name, requirement:requirement,
              minimum:strongpoint.minimum, attrition:strongpoint.attrition
            })) : '') + '</div>';
      }
      if (s.player.provs && s.player.provs.indexOf(pid) >= 0) {
        h += '<div class="progressnote">' + esc(FB.T('🏰 You hold this province.')) + '</div>';
      }
      const capitalCandidate = playerRealm && playerRealm.alive &&
        pid !== s.player.provinceId && holdId === 'player' &&
        s.player.provs && s.player.provs.indexOf(pid) >= 0;
      if (capitalCandidate) {
        const capitalStatus = FB.capitalRelocationStatus(s, pid);
        h += '<button type="button" class="actionbtn" id="btn-relocate-capital"' +
          (capitalStatus.ok ? '' : ' disabled') + '>' +
          esc(capitalStatus.householdOnly
            ? FB.T('🏰 Move household here…') : FB.T('🏰 Move capital here…')) +
          '<span class="adesc">' + esc(capitalStatus.ok
            ? capitalRelocationTerms(capitalStatus) : capitalStatus.reason) +
          '</span></button>';
      }
      const hostsHere = FB.armiesAt ? FB.armiesAt(s, pid) : [];
      if (hostsHere.length) {
        h += '<div class="progressnote warnote">' + esc(FB.T('⚔ Hosts in the field here:')) +
          ' ' + hostsHere.map(function (a) {
            const owner = a.realm === 'player' ? FB.T('Your host') :
              (FB.playerControlsHost && FB.playerControlsHost(s, a)
                ? FB.T('Host under your command')
                : (s.realms[a.realm] ? s.realms[a.realm].name : '?'));
            return esc(FB.T('{owner} (~{men})',
              { owner: owner, men: menText(s, a.men) }));
          }).join(' · ') + '</div>';
      }
      if (realm && s.pacts && s.pacts[rid] > s.turn) {
        h += '<div class="progressnote">' + esc(FB.T(
          '🕊 A pact of peace holds until {year} AD.',
          { year: FB.dateAtTurn(s, s.pacts[rid]).year })) + '</div>';
      }
      h += panelh('Notable folk');
      const rulers = landRulers(s, pid);
      if (rulers.length) {
        h += landRulerRow(s, rulers[0]);
        const vassalSummary = landVassalSummary(s, holdId);
        if (vassalSummary) h += landVassalSummaryHtml(s, vassalSummary);
        for (let i = 1; i < rulers.length; i++) {
          h += landRulerRow(s, rulers[i]);
        }
        h += '<div class="hint" style="margin:4px 0 0">' +
          esc(FB.T('Select a ruler for their character sheet and dealings.')) +
          '</div>';
      } else {
        /* Defensive fallback for malformed saves or exceptional settled
           counties whose political ruler cannot be resolved. */
        const nb = FB.provNotables(s, pid);
        if (nb.length) {
          for (const c of nb) {
            let meta = epithetText(s, c) ||
              (c.role ? roleName(c.role) : '');
            meta = (meta ? meta + ' · ' : '') +
              FB.T('age {age}', { age: FB.ageOf(c, s.date.year) });
            h += charRow(s, c, meta, true);
          }
          h += '<div class="hint" style="margin:4px 0 0">' +
            esc(FB.T('Tap a person for their sheet — and your dealings with them.')) +
            '</div>';
        } else {
          h += '<div class="cmeta" style="font-size:var(--ui-label-size)">' +
            esc(FB.T('No one of note.')) + '</div>';
        }
      }
    }
    h += '<div style="margin-top:10px"><button class="btn small" id="btn-center-home">⌂ Center on home</button></div>';
    if (!replacePanelMarkup('land', box, h)) {
      refreshLiveCountyWeather(); // a live tick may have changed the kept rows since
      FB.paintFaces(box, s);
      return;
    }
    FB.localizeTree(box);
    FB.paintFaces(box, s);
    paintWeatherSigns(box);
    bindFaithDetails(box);
    if (SH.bindCardInfoToggles) SH.bindCardInfoToggles(box);
    const b = $('btn-center-home');
    if (b) b.addEventListener('click', function () { FB.map.centerHome(); });
    const herds = $('btn-family-herds');
    if (herds) herds.addEventListener('click', function () { UI.showHerds(); });
    const countyMarket = $('county-market');
    if (countyMarket) countyMarket.addEventListener('click', function () {
      UI.showMarket(pid, FB.map.marketGood || 'provisions');
    });
    const relocate = $('btn-relocate-capital');
    if (relocate) relocate.addEventListener('click', function () {
      UI.showCapitalRelocation(pid);
    });
    const landVassals = box.querySelector('[data-land-vassals]');
    if (landVassals) landVassals.addEventListener('click', function () {
      UI.showGovernance('vassals');
    });
    const landVassalToggle = box.querySelector('[data-land-vassal-toggle]');
    if (landVassalToggle) landVassalToggle.addEventListener('click', function () {
      const expanded = landVassalToggle.getAttribute('aria-expanded') === 'true';
      const extra = box.querySelectorAll('[data-land-vassal-extra]');
      for (const row of extra) row.hidden = expanded;
      landVassalToggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      landVassalToggle.setAttribute('aria-label', expanded
        ? FB.T('Show all {count} direct {term:vassal.other}', {
          count:box.querySelectorAll('.land-vassal-summary-row').length
        }) : FB.T('Show only the top 3 {term:vassal.other}'));
      landVassalToggle.textContent = expanded
        ? FB.T('+{count} more', { count:extra.length })
        : FB.T('Show top 3');
    });
    box.querySelectorAll('.community-project-control').forEach(function (btn) {
      btn.addEventListener('click', function () {
        UI.showCountyCommunityProjectPicker(
          btn.getAttribute('data-community-pid'),
          btn.getAttribute('data-community-kind'));
      });
    });
    box.querySelectorAll('.community-project-stop').forEach(function (btn) {
      btn.addEventListener('click', function () {
        UI.showCountyCommunityProjectStop(
          btn.getAttribute('data-community-pid'),
          btn.getAttribute('data-community-kind'));
      });
    });
    const hostSplit = $('btn-host-split');
    const holyWarOverview = box.querySelector('[data-holy-war-overview-link]');
    if (holyWarOverview) holyWarOverview.addEventListener('click', UI.showHolyWarOverview);
    const hostPicker = $('county-host-picker');
    const hostSort = $('county-host-sort');
    if (hostSort) hostSort.addEventListener('click', function () {
      const scroll = box.scrollTop;
      countyHostSort = countyHostSort === 'name' ? 'size' : 'name';
      renderProv();
      box.scrollTop = scroll;
      const replacement = $('county-host-sort');
      if (replacement) replacement.focus({ preventScroll:true });
    });
    if (hostPicker) hostPicker.addEventListener('change', function () {
      const scroll = box.scrollTop;
      inspectedCountyHost = { state:s, pid:pid, id:hostPicker.value };
      const tooltip = $('tooltip');
      if (tooltip) tooltip.classList.add('hidden');
      renderProv();
      box.scrollTop = scroll;
      const replacement = $('county-host-picker');
      if (replacement) replacement.focus({ preventScroll:true });
      if (FB.map) FB.map.request();
    });
    if (hostSplit && hostToShow) hostSplit.addEventListener('click', function () {
      if (FB.splitHost) FB.splitHost(s, hostToShow);
      if (FB.map) FB.map.request();
      renderProv();
    });
    const hostDemuster = $('btn-host-demuster');
    if (hostDemuster && hostToShow) hostDemuster.addEventListener('click', function () {
      if (FB.state !== s) return;
      const status = landDemusterStatus(s, hostToShow);
      if (!status || !status.ok) return;
      const scroll = box.scrollTop;
      if (!FB.demusterPlayerHost(s)) return;
      FB.game.passDay({ skipFocus:true });
      UI.refresh();
      box.scrollTop = scroll;
      const picker = $('county-host-picker');
      if (picker) picker.focus({ preventScroll:true });
      if (FB.map) FB.map.request();
    });
    const hostMerge = $('btn-host-merge');
    if (hostMerge && hostToShow) hostMerge.addEventListener('click', function () {
      const partner = FB.mergeableHost ? FB.mergeableHost(s, hostToShow) : null;
      if (partner && FB.mergeHosts) FB.mergeHosts(s, hostToShow, partner);
      if (FB.map) FB.map.request();
      renderProv();
    });
    const hostHalt = $('btn-host-halt');
    if (hostHalt && hostToShow) hostHalt.addEventListener('click', function () {
      /* the keyboard twin of tapping the selected host: halt and hold */
      hostToShow.path = []; hostToShow.goal = null; hostToShow.moveLeft = 0; hostToShow.huntPrey = null;
      hostToShow.manual = 0; hostToShow.holdManual = 1;
      delete hostToShow.autoResupply;
      delete hostToShow.automatedOrder;
      delete hostToShow.eventOrder;
      FB.selectArmy(null);
      if (FB.map) FB.map.request();
      renderProv();
    });
    document.querySelectorAll('#tab-prov .settlink').forEach(function (btn) {
      btn.addEventListener('click', function () { FB.map.centerOn(pid); UI.showSettlement(pid, +btn.dataset.sett); });
    });
    document.querySelectorAll('#tab-prov [data-war-realm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        UI.showLiegeModal(btn.dataset.warRealm);
      });
    });
  }

  SH.logRenderedTail = null; SH.logRenderedLen = -1; // skip identical rebuilds on quiet ticks
  SH.logRenderedHeader = ''; SH.logRenderedLocale = ''; // append-path validity keys
  SH.logFilter = SH.logFilter || 'all';
  SH.logRenderedFilter = '';
  let chronicleEnglishPending = false;
  let chronicleEnglishFailed = false;
  function receiptImpactClass(record) {
    if (record.lethal) return 'danger';
    if (record.amount < 0 || record.action === 'remove' || record.action === 'lose') {
      return 'cost';
    }
    if (record.amount > 0 || record.action === 'add') return 'gain';
    return 'neutral';
  }
  function choiceReceiptHtml(s, receipt) {
    if (!receipt || !receipt.title || !receipt.option) return '';
    const context = { state:s, viewer:s.player.charId };
    const title = FB.renderMessage(receipt.title, context);
    const option = FB.renderMessage(receipt.option, context);
    const outcome = receipt.outcome ? FB.renderMessage(receipt.outcome, context) : '';
    let h = '<div class="choice-receipt-title">' + esc(title) + '</div>' +
      '<div class="choice-receipt-option"><span>' + esc(FB.T('Choice')) +
      '</span> ' + esc(option) + '</div>';
    if (outcome) h += '<div class="choice-receipt-outcome">' + esc(outcome) + '</div>';
    const impacts = (receipt.impacts || []).filter(function (record) {
      return !FB.eventImpactVisible || FB.eventImpactVisible(record);
    });
    if (impacts.length) {
      h += '<div class="event-impact-chips chronicle">';
      for (let i = 0; i < impacts.length; i++) {
        const tone = receiptImpactClass(impacts[i]);
        h += FB.eventImpactChipTexts(s, impacts[i], 'resolved').map(function (text) {
          return '<span class="event-impact-chip ' + tone + '">' + esc(text) + '</span>';
        }).join('');
      }
      h += '</div>';
    }
    return h;
  }
  function logEntryHtml(s, e) {
    const logDate = e.d
      ? FB.T('{season} {day}, {year}', {
        season: FB.seasonName(e.s), day: e.d, year: e.y
      })
      : FB.T('{season}, {year}', { season: FB.seasonName(e.s), year: e.y });
    const receipt = e.kind === 'choice' && e.receipt
      ? choiceReceiptHtml(s, e.receipt) : '';
    const reportId = e.hostileReportId;
    const reportKind = e.hostileReportKind;
    const content = receipt || esc(FB.newsText(e, s, s.player.charId));
    let body = content;
    if (reportId && reportKind) {
      const label = reportKind === 'raid' ? FB.T('View raid report')
        : (reportKind === 'battle' ? FB.T('View battle report')
          : FB.T('View war report'));
      body = '<button type="button" class="chronicle-hostile-link" data-hostile-report="' +
        esc(reportId) + '">' + content +
        '<span class="chronicle-hostile-link-label">' + esc(label) + ' →</span></button>';
    }
    return '<div class="logentry' + (receipt ? ' choice-entry' : '') +
      (reportId && reportKind ? ' hostile-entry' : '') + '">' +
      '<span class="ldate">' + esc(logDate) + '</span><br>' +
      body + '</div>';
  }
  function logMatches(e, filter) {
    if (filter === 'choices') return !!(e && e.kind === 'choice');
    if (filter === 'news') return !(e && e.kind === 'choice');
    return true;
  }
  function logControlsHtml() {
    const filters = [
      { id:'all', label:FB.T('All') },
      { id:'choices', label:FB.T('Choices') },
      { id:'news', label:FB.T('News') }
    ];
    let h = '<div class="chronicle-filters" role="group" aria-label="' +
      esc(FB.T('Chronicle filter')) + '">';
    for (let i = 0; i < filters.length; i++) {
      const active = filters[i].id === SH.logFilter;
      h += '<button type="button" data-chronicle-filter="' + filters[i].id +
        '" aria-pressed="' + (active ? 'true' : 'false') + '"' +
        (active ? ' class="active"' : '') + '>' + esc(filters[i].label) + '</button>';
    }
    return h + '</div><button type="button" class="btn chronicle-full-link" ' +
      'data-chronicle-full>' + esc(FB.T('Explore full Chronicle')) + '</button>' +
      '<button type="button" class="btn chronicle-full-link" data-life-collection>' +
      esc(FB.T('Remembered lives')) + '</button>';
  }
  function fullChronicleNeedsEnglish(state) {
    const archive = state && state.chronicle;
    if (!archive || !Array.isArray(archive.strings)) return false;
    const generated = FBDATA.lang.en && FBDATA.lang.en.entries;
    for (let i = 0; i < archive.strings.length; i++) {
      const key = archive.strings[i];
      if (!FB.englishMessage(key) && !(generated && generated[key])) return true;
    }
    return false;
  }
  function openFullChronicle(button) {
    const state = FB.state;
    if (!state || !FB.save || !FB.save.chronicleData ||
        !UI.showChronicleViewer) return;
    function open() {
      if (FB.state !== state) return;
      const data = FB.save.chronicleData(state);
      /* Resolving a missing English message rerenders the retained Chronicle
         before this callback runs, so restore focus to its live replacement. */
      const returnFocus = document.documentElement.contains(button)
        ? button : ($('tab-log') &&
          $('tab-log').querySelector('[data-chronicle-full]'));
      if (!data || !UI.showChronicleViewer(data, {
        back:UI.closeModal,
        returnFocus:returnFocus
      })) {
        UI.toast('The full Chronicle could not be opened.');
      }
    }
    if (fullChronicleNeedsEnglish(state) && FB.ensureEnglishCatalog) {
      const wasPaused = !!(FB.game && FB.game.paused);
      if (!wasPaused && FB.game) FB.game.paused = true;
      button.disabled = true;
      button.textContent = FB.T('Loading full Chronicle…');
      FB.ensureEnglishCatalog(function () {
        if (FB.state !== state) return;
        if (!wasPaused && FB.game) FB.game.paused = false;
        button.disabled = false;
        button.textContent = FB.T('Explore full Chronicle');
        open();
      });
      return;
    }
    open();
  }
  function wireLogControls(box) {
    const lives = box.querySelector('[data-life-collection]');
    if (lives && !lives.getAttribute('data-life-wired')) {
      lives.setAttribute('data-life-wired', 'true');
      lives.onclick = function () { UI.showLifeHistoryCollection(); };
    }
    box.querySelectorAll('[data-chronicle-filter]').forEach(function (button) {
      if (button.getAttribute('data-chronicle-filter-wired')) return;
      button.setAttribute('data-chronicle-filter-wired', 'true');
      button.addEventListener('click', function () {
        UI.setChronicleFilter(button.getAttribute('data-chronicle-filter'));
      });
    });
    box.querySelectorAll('[data-hostile-report]').forEach(function (button) {
      if (button.getAttribute('data-hostile-report-wired')) return;
      button.setAttribute('data-hostile-report-wired', 'true');
      button.addEventListener('click', function () {
        if (UI.showHostileReport) {
          UI.showHostileReport(button.getAttribute('data-hostile-report'));
        }
      });
    });
    const full = box.querySelector('[data-chronicle-full]');
    if (full && !full.getAttribute('data-chronicle-full-wired')) {
      full.setAttribute('data-chronicle-full-wired', 'true');
      full.addEventListener('click', function () {
        openFullChronicle(full);
      });
    }
  }
  function renderLog() {
    const s = FB.state;
    const tail = s.log.length ? s.log[s.log.length - 1] : null;
    const prefs = FB.game.uiPrefs;
    const audienceKey = [prefs.newsFamily !== false, prefs.newsRealm !== false, prefs.newsAll === true].join('|');
    const header = '<div class="panelh">' + esc(FB.game && FB.game.observe
      ? FB.T('Chronicle of the realms')
      : SH.chronicleTitle(s.chars[s.player.charId].dyn)) +
      '</div>';
    const box = $('tab-log');
    let missingEnglish = false;
    if (!FBDATA.lang.en && !chronicleEnglishFailed) {
      for (let i = s.log.length - 1, seen = 0; i >= 0 && seen < 80; i--) {
        if (!logMatches(s.log[i], SH.logFilter)) continue;
        seen++;
        const entry = s.log[i];
        const receipt = entry && entry.receipt;
        const messages = [entry && entry.msg, receipt && receipt.title,
          receipt && receipt.option, receipt && receipt.outcome];
        for (let j = 0; j < messages.length; j++) {
          if (messages[j] && typeof messages[j].key === 'string' &&
              !FB.englishMessage(messages[j].key)) {
            missingEnglish = true;
            break;
          }
        }
        if (missingEnglish) break;
      }
    }
    if (missingEnglish && FB.ensureEnglishCatalog) {
      if (!chronicleEnglishPending) {
        chronicleEnglishPending = true;
        FB.ensureEnglishCatalog(function (loaded) {
          chronicleEnglishPending = false;
          chronicleEnglishFailed = !loaded;
          SH.logRenderedTail = null;
          SH.logRenderedLen = -1;
          if (FB.state && SH.activeTab === 'log') renderLog();
        });
      }
      box.innerHTML = header + logControlsHtml() +
        '<div class="chronicle-entries"><div class="logentry">' +
        esc(FB.T('Loading Chronicle…')) + '</div></div>';
      wireLogControls(box);
      return;
    }
    if (tail === SH.logRenderedTail && s.log.length === SH.logRenderedLen &&
        audienceKey === SH.logRenderedAudience && SH.logFilter === SH.logRenderedFilter) return;
    /* The log grows by appends (truncation only bites far above the visible
       window), so fresh entries are prepended and the overflow trimmed — the
       DOM ends identical to a full rebuild without reparsing 80 nodes. Any
       other shape (a load, a dynasty rename, a locale switch, truncation
       reaching the window) falls back to the rebuild. */
    const priorTailIndex = SH.logRenderedTail ? s.log.indexOf(SH.logRenderedTail) : -1;
    const canAppend = tail !== SH.logRenderedTail &&
      priorTailIndex >= 0 && audienceKey === SH.logRenderedAudience &&
      (SH.logRenderedEntries || []).every(function (entry) { return s.log.indexOf(entry) >= 0; }) &&
      header === SH.logRenderedHeader && FB.locale === SH.logRenderedLocale &&
      SH.logFilter === SH.logRenderedFilter &&
      box.querySelector('.chronicle-entries');
    if (canAppend) {
      const from = priorTailIndex + 1, to = s.log.length;
      let add = '';
      const addedEntries = [];
      for (let i = to - 1; i >= from; i--) {
        if (logMatches(s.log[i], SH.logFilter)) { add += logEntryHtml(s, s.log[i]); addedEntries.push(s.log[i]); }
      }
      SH.logRenderedEntries = addedEntries.concat(SH.logRenderedEntries || []).slice(0, 80);
      const entries = box.querySelector('.chronicle-entries');
      if (add) entries.insertAdjacentHTML('afterbegin', add);
      while (entries.querySelectorAll('.logentry').length > 80) {
        entries.removeChild(entries.lastElementChild);
      }
      SH.logRenderedTail = tail; SH.logRenderedLen = to;
      FB.localizeTree(box);
      wireLogControls(box);
      return;
    }
    SH.logRenderedTail = tail; SH.logRenderedLen = s.log.length;
    SH.logRenderedAudience = audienceKey;
    SH.logRenderedHeader = header; SH.logRenderedLocale = FB.locale;
    SH.logRenderedFilter = SH.logFilter;
    let h = header + logControlsHtml() + '<div class="chronicle-entries">';
    let rendered = 0;
    SH.logRenderedEntries = [];
    for (let i = s.log.length - 1; i >= 0 && rendered < 80; i--) {
      if (!logMatches(s.log[i], SH.logFilter)) continue;
      h += logEntryHtml(s, s.log[i]);
      SH.logRenderedEntries.push(s.log[i]);
      rendered++;
    }
    h += '</div>';
    box.innerHTML = h;
    FB.localizeTree(box);
    wireLogControls(box);
  }

  UI.setChronicleFilter = function (filter) {
    if (filter !== 'choices' && filter !== 'news') filter = 'all';
    if (SH.logFilter === filter && SH.logRenderedFilter === filter) return;
    SH.logFilter = filter;
    SH.logRenderedTail = null;
    SH.logRenderedLen = -1;
    if (FB.state) renderLog();
  };

  function selfDrawerOpen() {
    return document.body.classList.contains('showself');
  }

  let selfDrawerResumePlay = false;
  function selfDrawerUsesOverlay() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 820px), (max-height: 520px)').matches;
  }
  function pauseForSelfDrawer() {
    if (!selfDrawerUsesOverlay() || selfDrawerOpen() || !FB.game ||
        FB.game.observe) return;
    const wasRunning = !FB.game.paused;
    selfDrawerResumePlay = wasRunning && !FB.game.fastForwarding;
    if (wasRunning && FB.game.setPaused) FB.game.setPaused(true);
  }
  function restoreAfterSelfDrawer() {
    const resume = selfDrawerResumePlay;
    selfDrawerResumePlay = false;
    if (resume && FB.game && FB.game.setPaused) FB.game.setPaused(false);
  }

  function openSelfDrawerRaw() {
    pauseForSelfDrawer();
    document.body.classList.add('showself');
    if (FB.state && !(FB.game && FB.game.observe)) {
      renderTab(activeLeftTab);
      updateTabNudges(FB.state);
    }
    if (UI.refreshCoachmarkTarget) UI.refreshCoachmarkTarget();
  }

  function closeSelfDrawerRaw() {
    document.body.classList.remove('showself');
    restoreAfterSelfDrawer();
    if ($('tb-portrait').offsetParent !== null) $('tb-portrait').focus();
    if (UI.refreshCoachmarkTarget) UI.refreshCoachmarkTarget();
  }

  function closeSelfDrawer() {
    if (!selfDrawerOpen()) return;
    closeSelfDrawerRaw();
    mobileNavClosed('self-drawer', false);
  }

  function closeSelfDrawerForTimeControl() {
    if (!selfDrawerUsesOverlay() || !selfDrawerOpen()) return false;
    /* Play and fast-forward own the next clock state themselves. Do not let
       the drawer's ordinary close path briefly restore its prior running
       state before the selected time control is applied. */
    selfDrawerResumePlay = false;
    closeSelfDrawer();
    return true;
  }

  function setTab(name, opts) {
    if (FB.game && FB.game.observe && (name === 'actions' || name === 'network')) return;
    const isLeft = LEFT_TABS.indexOf(name) >= 0;
    const previousTab = SH.activeTab;
    const drawerWasOpen = selfDrawerOpen();
    /* System reach telemetry: a switch to another panel, or opening the
       Self/Kin drawer, counts as a use of that panel. */
    if ((isLeft ? activeLeftTab !== name || !drawerWasOpen : previousTab !== name) &&
        FB.game && FB.game.noteTabUse) {
      FB.game.noteTabUse(name);
    }
    if (isLeft) activeLeftTab = name; else SH.activeTab = name;
    const bar = isLeft ? '#lefttabs .tab' : '#sidetabs .tab';
    document.querySelectorAll(bar).forEach(function (t) { t.classList.toggle('active', t.dataset.tab === name); });
    const body = isLeft ? $('leftbody') : $('sidebody');
    body.querySelectorAll('.tabpane').forEach(function (p) { p.classList.remove('active'); });
    $('tab-' + name).classList.add('active');
    // on compact phone/tablet layouts Self/Kin is a drawer (body.showself);
    // the class is inert on desktop
    if (isLeft) {
      if (!drawerWasOpen) pauseForSelfDrawer();
      document.body.classList.add('showself');
    } else {
      document.body.classList.remove('showself');
      if (drawerWasOpen) restoreAfterSelfDrawer();
    }
    /* A tab switch changes only one retained panel column. Rendering the
       other column here used to make a Deeds/Land rebuild part of every
       Self/Kin switch, and repeated all Self/Kin calculations and portrait
       checks when moving among the right-hand tabs. Full UI.refresh calls
       still update both visible columns after actual game-state changes. */
    if (FB.state) {
      if (FB.game && FB.game.observe) {
        renderTab(name === 'prov' ? 'prov' : 'log');
      } else {
        renderTab(name, !!(opts && opts.reuse));
        updateTabNudges(FB.state);
        refreshRecurringDeedAlerts();
      }
    }
    if (isLeft && !drawerWasOpen) {
      mobileNavPush('self-drawer', closeSelfDrawerRaw, openSelfDrawerRaw,
        selfDrawerOpen, function () { return true; });
    } else if (!isLeft && drawerWasOpen) {
      mobileNavClosed('self-drawer', false);
    }
    if (!isLeft && name !== previousTab && !(opts && opts.history === false)) {
      mobileNavPush('panel-tab',
        function () { setTab(previousTab, { history:false, reuse:true }); },
        function () { setTab(name, { history:false, reuse:true }); },
        function () { return SH.activeTab === name && !selfDrawerOpen(); },
        function () { return true; });
    }
    // Family track: the Kin tab teaches the family side — stamp its step once
    if (name === 'family' && FB.tutorialActive && FB.tutorialActive(FB.state)) {
      FB.state.player.flags.tut_kin_tab = 1;
    }
    if (UI.maybeTabTip) UI.maybeTabTip(name);
    if (UI.refreshCoachmarkTarget) UI.refreshCoachmarkTarget();
  }

  UI.cycleTab = function (dir) {
    const order = (FB.game && FB.game.observe)
      ? ['prov', 'log'] : ['actions', 'prov', 'network', 'log'];
    let i = order.indexOf(SH.activeTab) + dir;
    if (i < 0) i = order.length - 1;
    if (i >= order.length) i = 0;
    setTab(order[i], { reuse:true });
  };

  UI.showTab = function (name, opts) { setTab(name, opts); };


  /* ===== shared exports (bound by the later UI files) ===== */
  SH.ACTION_SHORTCUT_KEYS = ACTION_SHORTCUT_KEYS;
  SH.actionShortcutStatus = actionShortcutStatus;
  SH.closeSelfDrawer = closeSelfDrawer;
  SH.closeSelfDrawerForTimeControl = closeSelfDrawerForTimeControl;
  SH.equipmentBlockedText = equipmentBlockedText;
  SH.equipmentSheetHtml = equipmentSheetHtml;
  SH.focusShortcutTarget = focusShortcutTarget;
  SH.itemSlotLabel = itemSlotLabel;
  SH.itemWearerText = itemWearerText;
  SH.livelihoodNote = livelihoodNote;
  SH.markActionsDirty = markActionsDirty;
  SH.mapGroupOf = mapGroupOf;
  SH.mapHighlightColorOf = mapHighlightColorOf;
  SH.selectOnMap = selectOnMap;
  SH.syncMapEnemies = syncMapEnemies;
  SH.relationText = relationText;
  SH.renderActions = renderActions;
  SH.renderActiveTab = renderActiveTab;
  SH.refreshVisibleDeedStatuses = refreshVisibleDeedStatuses;
  SH.setTab = setTab;
  SH.shortcutBindings = shortcutBindings;
  SH.shortcutFamilyLabel = shortcutFamilyLabel;
  SH.traitClassName = traitClassName;
  SH.wireEquipmentButtons = wireEquipmentButtons;
})();
