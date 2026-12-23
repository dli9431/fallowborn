/* Fallowborn — UI: top bar refresh: stats, portrait, date, pause/skip controls (split from ui.js). Loads after
   ui_misc.js; shares internals through FB.ui._shared. */
/* Contents: top bar & panels */
window.FB = window.FB || {};

(function () {
  'use strict';

  const UI = FB.ui;
  const SH = UI._shared;
  const $ = SH.$;
  const automationAccess = SH.automationAccess;
  const esc = SH.esc;
  const renderActiveTab = SH.renderActiveTab;

  /* ================= top bar & panels ================= */
  /* Refresh requests coalesce: a burst of calls in one JS turn (a day tick,
     an autoresolve chain, a whole fast-forward) updates on the next animation
     frame. Natural ticks may refresh only the lightweight chrome. */
  let refreshQueued = false;
  let queuedRefreshKind = 0; // 1 = natural live tick, 2 = exact/player-driven
  let refreshDeferredForFastForward = false;
  let refreshDeferredForMapInteraction = 0;
  function mapInteractionActive() {
    return !!(FB.map && FB.map.isInteracting && FB.map.isInteracting());
  }
  UI.refresh = function (options) {
    const refreshKind = options && options.liveTick ? 1 : 2;
    /* Mark Deeds stale at request time, before coalescing or deferral, so a
       tab click cannot reuse it while a state-changing refresh is pending. */
    if (SH.markActionsDirty) SH.markActionsDirty();
    if (FB.game && FB.game.fastForwarding) {
      refreshDeferredForFastForward = true;
      return;
    }
    if (mapInteractionActive()) {
      if (refreshKind > refreshDeferredForMapInteraction) {
        refreshDeferredForMapInteraction = refreshKind;
      }
      return;
    }
    if (refreshKind > queuedRefreshKind) queuedRefreshKind = refreshKind;
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(function () {
      if (FB.loadTiming) FB.loadTiming.measure('Render interface',renderQueuedRefresh);
      else renderQueuedRefresh();
    });
  };
  function renderQueuedRefresh() {
    refreshQueued = false;
    const runKind = queuedRefreshKind;
    queuedRefreshKind = 0;
    if (FB.game && FB.game.fastForwarding) {
      refreshDeferredForFastForward = true;
      return;
    }
    if (mapInteractionActive()) {
      if (runKind > refreshDeferredForMapInteraction) {
        refreshDeferredForMapInteraction = runKind;
      }
      return;
    }
    if (FB.state && FB.tutorialCheck) FB.tutorialCheck(FB.state);
    if (FB.state && FB.music) FB.music.sync(FB.state);
    if (FB.loadTiming) FB.loadTiming.measure('Render top bar and panels',refreshNow,null,[runKind === 1]);
    else refreshNow(runKind === 1);
    if (FB.mapOverlays) FB.mapOverlays.day(); // the weather on the map follows the date
    SH.syncMapEnemies(); // and the red of the selected realm's enemies its wars
    if (UI.refreshCoachmarkTarget) UI.refreshCoachmarkTarget();
    if (UI.maybeShowCoachmark) UI.maybeShowCoachmark();
  }
  UI.flushFastForwardRefresh = function (options) {
    if (!refreshDeferredForFastForward && refreshQueued) return;
    refreshDeferredForFastForward = false;
    /* Fast-forward completion deliberately supplies a live-tick refresh: the
       visible catalogue/panel stays mounted while chrome catches up. Other
       callers retain the exact-refresh default. */
    UI.refresh(options);
  };
  UI.flushMapInteractionRefresh = function () {
    if (!refreshDeferredForMapInteraction) return;
    const refreshKind = refreshDeferredForMapInteraction;
    refreshDeferredForMapInteraction = 0;
    UI.refresh(refreshKind === 1 ? { liveTick:true } : undefined);
  };

  /* last season's measured net change, as a small ± beside a topbar stat;
     tiny drifts keep one decimal so a slow trickle does not read as +0 */
  function netBadge(v, money) {
    if (v === undefined || v === null) return '';
    const r = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    if (!r) return '';
    const value = money ? (r > 0 ? '+' : '') + FB.money(r, { omitPrimarySymbol:true }) :
      FB.signedNumber(r);
    return ' <span class="net ' + (r > 0 ? 'op-good' : 'op-bad') + '">' + esc(value) + '</span>';
  }

  /* a source amount in the breakdown: same rounding as the net badge */
  function fmtAmt(v, money) {
    const r = Math.abs(v) < 10 ? Math.round(v * 10) / 10 : Math.round(v);
    return money ? (r > 0 ? '+' : '') + FB.money(r) : FB.signedNumber(r);
  }

  /* the topbar stat breakdown (hover on desktop, tap for the modal): what
     gold/prestige/piety the player's station brings in each season, source
     by source — focus, rents, dues, buildings, household, treasures, upkeep */
  /* A matching affinity building's personal ruler bonus is paid each season
     with the household's own piety and prestige; each building is named as
     its source. Returns a copy, leaving the breakdown itself unchanged. */
  function withRulerBonusLines(bd, stat) {
    if (stat !== 'piety' && stat !== 'prestige') return bd;
    const s = FB.state, extra = [];
    let sum = 0;
    for (const row of SH.buildingRulerBonusSources(s)) {
      const amount = Number(row.bonus[stat]) || 0;
      const def = FBDATA.buildings[row.id];
      if (!amount || !def) continue;
      sum += amount;
      extra.push({ label:FB.T('{building}: ruler bonus', {
        building:def.icon + ' ' + FB.dataText(s, s.player.charId, 'building', row.id, def, 'name')
      }), amount:amount });
    }
    return extra.length ? Object.assign({}, bd, { lines:bd.lines.concat(extra), total:bd.total + sum }) : bd;
  }

  function statBreakdownHtml(stat) {
    const bd = withRulerBonusLines(FB.incomeBreakdown(FB.state)[stat], stat);
    let h = '';
    function row(label, amount, extra) {
      return '<div class="bd-row' + (extra ? ' ' + extra : '') + '"><span>' + esc(label) + '</span>' +
        '<span class="bd-amt ' + (amount > 0 ? 'op-good' : amount < 0 ? 'op-bad' : '') + '">' +
        esc(fmtAmt(amount, stat === 'gold')) + '</span></div>';
    }
    if (stat === 'gold' && bd.groups) {
      for (const group of bd.groups) {
        h += '<section data-budget-group="' + esc(group.id) + '">';
        for (const line of group.lines) h += row(line.label, line.amount);
        h += row(group.label, group.total, 'bd-total bd-subtotal') + '</section>';
      }
    } else {
      for (const line of bd.lines) h += row(line.label, line.amount);
    }
    if (!bd.lines.length && !bd.annualTotal) h += '<div class="bd-note">' + esc(FB.T('No steady income yet.')) + '</div>';
    if (stat !== 'gold' && bd.lines.length) h += row(FB.T('Each season'), bd.total, 'bd-total');
    if (stat === 'prestige' && bd.annualTotal) {
      for (const line of bd.annualLines) h += row(line.label, line.amount);
      h += row(FB.T('Each new year'), bd.annualTotal, 'bd-total');
      h += '<div class="bd-note">' + esc(FB.T(
        'Paid once when the year turns, for ranks held then. Separate ranks add together; religious standings use only the highest bonus.')) + '</div>';
    }
    if (stat === 'gold' && bd.coinAdjustment) {
      h += '<div class="bd-row"><span>' + esc(FB.T('Annual coin adjustment (not in estimate)')) + '</span>' +
        '<span class="bd-amt ' + (bd.coinAdjustment > 0 ? 'op-good' :
          bd.coinAdjustment < 0 ? 'op-bad' : '') + '">' +
        esc(fmtAmt(bd.coinAdjustment, true)) + '</span></div>';
    }
    if (stat === 'gold' && FB.fiscalCrisisQuote && FB.station.isLanded(FB.state.player, FB.state)) {
      const fiscal = FB.fiscalCrisisQuote(FB.state);
      if (fiscal.warning || fiscal.active || fiscal.settlement) h += '<div class="bd-note op-bad">' + esc(FB.T('Fiscal pressure: {stage}/4. Open Coin & Credit for recovery options and settlement terms.', { stage:fiscal.stage })) + '</div>';
    }
    if (stat === 'gold' && FB.state.player.gold < -0.0001) {
      h += '<div class="bd-note op-bad">' + esc(FB.T(
        'Cash shortfall: future gold first brings the purse back to zero. This is not a signed loan and adds no interest or creditor claim.')) + '</div>';
    }
    h += '<div class="bd-note">' + esc(FB.T(
      'The ± beside the stat is last season’s real change — events and deeds included.')) + '</div>';
    if (!FB.game.uiPrefs || !FB.game.uiPrefs.hideBeginnerHints) {
      // one beginner teaching line per stat — the shared renderer feeds both
      // the desktop hover tooltip and the mobile tap sheet
      const teach = {
        gold:'Money pays for land, enterprises, gifts — and freedom.',
        prestige:FB.risePaths.names(FB.state) ? 'Prestige helps your household rise in rank.'
          : 'Prestige legitimizes advancement: freedom, a {term:manor}, a title.',
        piety:'Piety opens the church’s roads — blessings, offices, good standing.'
      }[stat];
      if (teach) h += '<div class="bd-note">🌱 ' + esc(FB.T(teach)) + '</div>';
    }
    if (stat === 'gold') h += row(FB.T('Estimated net each season'), bd.total, 'bd-total bd-net-total');
    return h;
  }

  /* The Play button shows one decorative scene of the current Daily Focus.
     Its CSS loop runs only while days pass, so pressing Play visibly sets the
     character to work. The label and scene are separate retained children:
     label updates never restart the animation. */
  const focusArtKinds = {
    study:'studying', play:'play', rest:'rest', pray:'prayer', work_land:'fieldwork',
    market:'market', keep_house:'household', trade_run:'caravan', practice_physic:'physic',
    craft_work:'crafting', keep_records:'writing', copy_books:'writing',
    scholarly_work:'studying', militia:'training', drill:'training',
    train_arms:'training', stand_guard:'guard', serve_church:'faithful',
    manage_manor:'manor', serve_lord:'hall', courtly_graces:'court', lead_host:'command',
    scheming:'intrigue', shepherd_diocese:'diocese', administer_temporalities:'temporalities',
    govern:'govern', patronize:'patronage'
  };
  const serviceFocusArtKinds = {
    helper:'service', storekeeper:'household', reeve:'manor', steward:'manor',
    tally:'writing', clerk:'writing', tutor:'tutoring', carrier:'carrying',
    buyer:'market', factor:'caravan', watch:'guard', guard:'guard',
    sergeant:'training', captain:'training'
  };
  const tenureFocusArtKinds = {
    latin_manorial:'fieldwork', irrigated_fellah:'irrigation',
    norse_coastal_service:'boats', pastoral_steppe:'herding',
    woodland_dependence:'woodland', pagan_household_service:'service',
    dependent_farming:'fieldwork', bound_house_service:serviceFocusArtKinds.helper
  };
  /* Every scene the Play button draws, for validating focus variant scenes. */
  FB.focusArtScenes = function () {
    const out = [];
    [focusArtKinds, serviceFocusArtKinds, tenureFocusArtKinds].forEach(function (table) {
      Object.keys(table).forEach(function (key) {
        if (out.indexOf(table[key]) < 0) out.push(table[key]);
      });
    });
    return out.sort();
  };
  let endTurnLabel = null, endTurnHtml = '', focusArt = null, focusArtFitKey = '';
  function endTurnParts() {
    const btn = $('btn-endturn');
    if (!endTurnLabel || endTurnLabel.parentNode !== btn) {
      btn.textContent = '';
      endTurnLabel = document.createElement('span');
      endTurnLabel.className = 'endturn-label';
      focusArt = document.createElement('span');
      focusArt.id = 'focus-art';
      focusArt.className = 'focus-art';
      focusArt.setAttribute('aria-hidden', 'true');
      btn.appendChild(endTurnLabel);
      btn.appendChild(focusArt);
      endTurnHtml = '';
      focusArtFitKey = '';
    }
    return btn;
  }
  function setEndTurnLabel(html) {
    endTurnParts();
    if (endTurnHtml !== html) endTurnLabel.innerHTML = endTurnHtml = html;
  }
  function currentFocusArt(s) {
    const game = FB.game;
    if (!s || !s.player || s.player.dead || s.player.travel ||
        (game && (game.observe || game.pickMode))) return '';
    const id = s.player.focus;
    // A period or culture variant of the focus may name its own scene.
    let kind = FB.focusVariantArt ? FB.focusVariantArt(s, id) : '';
    if (kind) return FB.focusStatus && !FB.focusStatus(s, id).can ? '' : kind;
    if (id !== 'toil') {
      kind = Object.prototype.hasOwnProperty.call(focusArtKinds, id) ? focusArtKinds[id] : '';
    } else {
      const service = FB.householdServiceRecord && FB.householdServiceRecord(s);
      const tenure = FB.activeSerfTenure && FB.activeSerfTenure(s);
      if (service && service.status === 'active') {
        kind = Object.prototype.hasOwnProperty.call(serviceFocusArtKinds, service.roleId)
          ? serviceFocusArtKinds[service.roleId] : '';
      } else if (!tenure) kind = 'fieldwork';
      else if (Object.prototype.hasOwnProperty.call(tenureFocusArtKinds, tenure.archetypeId)) {
        kind = tenureFocusArtKinds[tenure.archetypeId];
      }
    }
    if (kind && FB.focusStatus && !FB.focusStatus(s, id).can) kind = '';
    return kind;
  }
  function refreshFocusArtClock() {
    if (!focusArt) return;
    const game = FB.game;
    focusArt.classList.toggle('is-playing', !!(game && !game.paused &&
      !game.fastForwarding && !game.observe && !game.pickMode && !document.hidden));
  }
  /* Show the scene only where the label still fits beside it: first with the
     Space keyhint, then without it (Space stays in the keyboard help). Layout
     is measured only when the scene, label, or viewport changes. */
  function refreshFocusArt(s) {
    const btn = endTurnParts();
    const kind = currentFocusArt(s);
    if (focusArt.getAttribute('data-focus-art') !== kind) focusArt.setAttribute('data-focus-art', kind);
    const fitKey = kind && [kind, endTurnHtml, window.innerWidth, window.innerHeight].join('|');
    if (fitKey !== focusArtFitKey) {
      focusArtFitKey = fitKey;
      btn.classList.remove('has-focus-art', 'focus-art-compact');
      // A hidden time bar has no width to measure: try again on a later refresh.
      if (kind && !btn.clientWidth) focusArtFitKey = '';
      else if (kind) {
        const fits = function () { return endTurnLabel.scrollWidth <= endTurnLabel.clientWidth + 1; };
        btn.classList.add('has-focus-art');
        if (!fits()) {
          btn.classList.add('focus-art-compact');
          // The bare label may still need the compact treatment without art.
          if (!fits()) btn.classList.remove('has-focus-art');
        }
      }
    }
    refreshFocusArtClock();
  }
  document.addEventListener('visibilitychange', refreshFocusArtClock);
  window.addEventListener('resize', function () {
    // In the middle of a day the refresh that ends the skip fits it instead.
    if (focusArtFitKey && !(FB.game && FB.game.dayOpen && FB.game.dayOpen())) refreshFocusArt(FB.state);
  });

  /* ===== the current goal (docs/designs/guidance.md) =====
     One goal at a time on the row above Play, so a player always sees what
     to work toward and can go straight to it. A pure projection of existing
     state, first match wins: the First steps checklist, an opening goal, a
     ruler agenda's open stage, then the next rank. Nothing is saved. The row
     is a guide hint, so Disable guide hints removes it. */
  const GOAL_ICONS = { checklist:'🧭', opening:'🎯', agenda:'👑', rank:'⬆️' };
  let rankGoalKey = '', rankGoalTitle = '';
  // The next rank's title, derived at most once per game day.
  function nextRankTitle(s) {
    const key = s.turn + '|' + s.player.charId + '|' + s.player.tier;
    if (key !== rankGoalKey) {
      rankGoalKey = key;
      const snap = FB.station.reaches({ tier:s.player.tier + 1 }, 0, s) && FB.rankTitleSnapshot ? FB.rankTitleSnapshot(s, s.player.tier + 1, null) : null;
      rankGoalTitle = snap && FB.renderTitleSnapshot ? FB.renderTitleSnapshot(snap) : '';
    }
    return rankGoalTitle;
  }
  function tutorialGoal(s) {
    if (!FB.tutorialActive || !FB.tutorialActive(s) || !FB.tutorialStatus) return null;
    const status = FB.tutorialStatus(s);
    if (!status || status.track.id !== 'first_steps') return null;
    const step = status.steps.filter(function (row) { return !row.done; })[0];
    return step ? { kind:'checklist', step:step.id, text:FB.T('Next: {step}', { step:step.label }), progress:'' } : null;
  }
  function agendaGoal(s) {
    const ids = FB.stories ? FB.stories.attached(s) : [];
    for (const id of ids) {
      const story = FB.stories.get(id);
      if (!story || !story.declaration || story.declaration.type !== 'ruler_agenda') continue;
      const status = FB.stories.status(s, id);
      if (!status || status.phase !== 'agenda_open') continue;
      return { kind:'agenda', storyId:id, text:status.name,
        progress:status.stage && status.stage !== status.name ? status.stage : '' };
    }
    return null;
  }
  function rankGoal(s) {
    if (FB.mobile && FB.mobile.leaderRole && FB.mobile.leaderRole(s)) return null;
    if (FB.station.personalRank && FB.station.personalRank(s)) return null;
    if (FB.station.isSerf(s.player, s) && FB.freedomPurchasePrice) {
      const price = FB.freedomPurchasePrice(s);
      if (Number.isFinite(price) && price > 0) {
        return { kind:'rank', go:'freedom', text:FB.T('Buy your freedom'),
          progress:FB.T('{money:have} of {money:need}', { have:Math.max(0, Math.floor(s.player.gold)), need:price }) };
      }
    }
    const title = nextRankTitle(s);
    return title ? { kind:'rank', go:'self', text:FB.T('Next rank: {title}', { title:title }), progress:'' } : null;
  }
  UI.currentGoal = function (s) {
    if (!s || !s.player || s.player.dead || (FB.game && FB.game.observe)) return null;
    if (FB.game && FB.game.uiPrefs && FB.game.uiPrefs.hideBeginnerHints) return null;
    const opening = FB.openingGoals && FB.openingGoals.current(s);
    return tutorialGoal(s) ||
      (opening ? { kind:'opening', storyId:opening.storyId, text:opening.name, progress:opening.progress } : null) ||
      agendaGoal(s) || rankGoal(s);
  };
  // The kind of the goal now shown, for telemetry: checklist, opening, agenda, rank or none.
  UI.currentGoalKind = function (s) {
    const goal = UI.currentGoal(s);
    return goal ? goal.kind : 'none';
  };
  /* Go where the current goal is advanced: the Daily Focus choice for the
     checklist's focus step, otherwise the checklist, the goal's story
     sheet, the freedom review in Deeds, or the next-step hint in Deeds. */
  UI.goToCurrentGoal = function () {
    const s = FB.state, goal = s && UI.currentGoal(s);
    if (!goal) return false;
    // System reach telemetry: the player followed the goal line.
    if (FB.game && FB.game.noteSystemUse) FB.game.noteSystemUse('use_goal');
    if (goal.step === 'choose_focus' && UI.revealFocusChoice &&
        UI.revealFocusChoice(s.player.focus)) return true;
    if (goal.kind === 'checklist' && UI.revealTutorialGuidance) return UI.revealTutorialGuidance();
    if (goal.storyId && UI.showStorySheet) {
      UI.showStorySheet(goal.storyId);
      return true;
    }
    if (goal.go === 'freedom' && UI.revealDeedAction &&
        UI.revealDeedAction(SH.freedomReviewDeedId(s))) return true;
    // The next-step hint is the Deeds next_steps section (data/actions.js).
    UI.showTab('actions');
    const hint = document.querySelector('#tab-actions [data-rise-hint], #tab-actions [data-rise-lordship], #tab-actions .path-hint');
    if (hint) hint.scrollIntoView({ block:'center' });
    return true;
  };
  let goalLineKey = null;
  function refreshGoalLine(s) {
    const el = $('goal-line');
    if (!el) return;
    const goal = s && !(FB.game && FB.game.pickMode) ? UI.currentGoal(s) : null;
    const key = goal ? [goal.kind, goal.text, goal.progress].join('|') : '';
    if (key === goalLineKey) return;
    goalLineKey = key;
    el.hidden = !goal;
    document.body.classList.toggle('has-goal-line', !!goal);
    if (!goal) {
      el.removeAttribute('data-goal-kind');
      el.textContent = '';
      return;
    }
    el.setAttribute('data-goal-kind', goal.kind);
    el.innerHTML = '<span class="goal-line-icon" aria-hidden="true">' + GOAL_ICONS[goal.kind] + '</span>' +
      '<span class="goal-line-text"><b>' + esc(goal.text) + '</b>' +
      (goal.progress ? ' <span class="goal-line-progress">' + esc(goal.progress) + '</span>' : '') + '</span>';
    el.setAttribute('aria-label', goal.progress
      ? FB.T('Current goal: {goal}. {progress}', { goal:goal.text, progress:goal.progress })
      : FB.T('Current goal: {goal}', { goal:goal.text }));
  }
  // The title has no campaign, so it shows no goal row and keeps no room for one.
  UI.clearGoalLine = function () { refreshGoalLine(null); };
  const goalLineButton = $('goal-line');
  if (goalLineButton) goalLineButton.addEventListener('click', function () { UI.goToCurrentGoal(); });

  /* The health lesson waits for a real loss: the shown (rounded) health
     falling below the value last shown for the same protagonist record.
     A loaded game or a new heir starts a fresh baseline. Presentation memory
     only; nothing is saved. */
  let healthShown = { player:null, charId:null, value:0 };
  function noteShownHealth(s, value) {
    const same = healthShown.player === s.player &&
      healthShown.charId === s.player.charId;
    const fell = same && value < healthShown.value;
    healthShown = { player:s.player, charId:s.player.charId, value:value };
    if (fell && UI.maybeHealthWarningTip) UI.maybeHealthWarningTip();
  }

  SH.crestKey = '';
  function refreshNow(liveTick) {
    const s = FB.state;
    refreshGoalLine(s && !s.player.dead ? s : null);
    if (!s || s.player.dead) {
      if (s && focusArt) refreshFocusArt(s);
      return;
    }
    if (UI.isMapFilterOverlayOpen && UI.isMapFilterOverlayOpen() &&
        UI.renderMapFilterOverlay) UI.renderMapFilterOverlay();
    if (UI.renderMapKey) UI.renderMapKey(); // names the season it shows
    // the fast-forward button's F hotkey badge (desktop only) — rendered every
    // refresh so it holds in both observe and normal modes and in every locale
    $('btn-skip').innerHTML = (FB.isTouch ? '' : '<span class="keyhint">F</span> ') + '▶▶';
    const dd = (s.date.day < 10 ? '\u00A0' : '') + s.date.day; // fixed 2-char day (nbsp — a plain space collapses in HTML)
    /* observe mode: no face, no purse — a nameless watcher and the date */
    if (FB.game.observe) {
      $('tb-name').textContent = FB.T('👁 Observing');
      $('tb-title').textContent = FB.T('the realms play out on their own');
      $('tb-date').innerHTML = '<span class="mono">' + esc(FB.T('{season} {day} · {year} AD', {
        season: FB.seasonName(s.date.season), day: dd, year: s.date.year
      })) + '</span>';
      setEndTurnLabel((FB.isTouch ? '' : '<span class="keyhint">Space</span> ') +
        '<span class="pp">' + esc(FB.T(FB.game.paused ? '▶ Play' : '❚❚ Pause')) + '</span>');
      refreshFocusArt(s);
      renderActiveTab(liveTick ? { liveTick:true } : undefined);
      if (UI.refreshSerfTenureSheet) UI.refreshSerfTenureSheet();
      return;
    }
    const me = s.chars[s.player.charId];
    $('tb-name').textContent = FB.playerPope && FB.playerPope(s)
      ? me.papalName || me.name : FB.fullName(me);
    // The portrait's target stamp makes this call a no-op while unchanged;
    // the separate crest key avoids redrawing heraldry on ordinary refreshes.
    const crestKey = FB.crestVisualKey(me.dyn || me.name, s);
    if (crestKey !== SH.crestKey) {
      SH.crestKey = crestKey;
      FB.drawCrest($('crest'), me.dyn || me.name, s);
    }
    /* paintPortrait already derives and checks its visual key. Calling
       characterVisualKey first duplicated the full portrait descriptor on
       every live day even when the retained canvas was already current. */
    FB.paintPortrait($('tb-portrait'), me, s.date.year, {
      state:s, profession:s.player.profession, tier:s.player.tier,
      ill:!!s.player.flags.ill
    });
    const pr = FB.world.byId[s.player.provinceId];
    $('tb-title').textContent = FB.styledTitle(s) + ' · ' + (pr ? FB.L(pr.name) : '?');
    const dateStr = FB.T('{season} {day} · {year} AD', {
      season: FB.seasonName(s.date.season), day: dd, year: s.date.year
    });
    const net = s.seasonNet || {};
    const coinIcon = FB.money(0, { style:'icon' });
    // Draw the coin locally so a missing emoji glyph cannot leave the purse blank.
    const coinHtml = coinIcon === '🪙'
      ? '<svg class="currency-coin" width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" focusable="false">' +
        '<circle cx="10" cy="10" r="9" fill="#d8b24a" stroke="#8a5e22"/>' +
        '<circle cx="10" cy="10" r="6.5" fill="none" stroke="#ffe6a0"/>' +
        '<path d="M10 5.5v9M8 6.5h4M8 13.5h4" fill="none" stroke="#8a5e22" stroke-width="1.5"/></svg>'
      : esc(coinIcon) + (coinIcon === '💰' ? ' ' : '');
    $('tb-gold').innerHTML = coinHtml + '<span class="mono' +
      (s.player.gold < -0.0001 ? ' op-bad' : '') + '">' +
      esc(FB.money(s.player.gold, { omitPrimarySymbol:true })) + '</span>' +
      netBadge(net.gold, true);
    $('tb-gold').setAttribute('aria-label', FB.T('{label}: {amount}', {
      label:FB.currencyLabel(), amount:FB.money(s.player.gold, { style:'long' })
    }));
    $('tb-prestige').innerHTML = '⭐ <span class="mono">' + Math.floor(s.player.prestige) + '</span>' + netBadge(net.prestige);
    $('tb-piety').innerHTML = FB.religionOf(me.religion, s).icon + ' <span class="mono">' + Math.floor(s.player.piety) + '</span>' + netBadge(net.piety);
    $('tb-health').innerHTML = '❤️ <span class="mono">' + Math.round(me.health) + '</span>';
    noteShownHealth(s, Math.round(me.health));
    $('tb-date').innerHTML = '<span class="mono">' + dateStr + '</span>';
    const kh = FB.isTouch ? '' : '<span class="keyhint">Space</span> ';
    setEndTurnLabel(kh + '<span class="pp">' +
      esc(FB.T(FB.game.paused ? '▶ Play' : '❚❚ Pause')) + '</span>');
    refreshFocusArt(s);
    const autoAccess = automationAccess(s);
    $('btn-auto').innerHTML = (FB.isTouch ? '' : '<span class="keyhint">V</span> ') + '⚙' +
      (FB.game.auto && (FB.game.auto.minor || FB.game.auto.major || FB.game.auto.war || FB.game.auto.all ||
        (autoAccess.hosts && FB.game.auto.hosts &&
          FB.game.auto.hosts !== 'manual') ||
        (autoAccess.build && FB.game.auto.build) ||
        (autoAccess.research && FB.game.auto.research) ||
        (FB.game.auto.recurringDeeds && Object.keys(FB.game.auto.recurringDeeds).length &&
          FB.recurringDeeds && FB.recurringDeeds(s, true).some(function (deed) {
            return FB.game.auto.recurringDeeds[deed.id] === true;
          }))) ? '✓' : '');
    renderActiveTab(liveTick ? { liveTick:true } : undefined);
    if (UI.refreshSerfTenureSheet) UI.refreshSerfTenureSheet();
  }

  /* ===== shared exports (bound by the later UI files) ===== */
  SH.fmtAmt = fmtAmt;
  SH.statBreakdownHtml = statBreakdownHtml;
})();
