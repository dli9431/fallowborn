/* Fallowborn — desktop keyboard controls.
   Arrows pan · Shift+arrows jump to a neighboring province · PgUp/PgDn zoom ·
   +/- game speed (zoom on the start-picker map) · H home · Enter select
   province at screen center · in Deeds and Network, digits select a section and
   QWE / ASD / ZXC activate its first nine items (Shift+QWE / ASD / ZXC for
   items 10-18) ·
   digits select UI sections; dialog actions use the same letter grid · Space or E play/pause · F skip to the next
   happening · V autoresolve settings · T/G/B/Y/N/U open Self/Kin/Deeds/Land/
   Network/Chronicle panels · configurable unused letters fire semantic action
   bindings · [ ] cycle panels · Esc menu / back / close dialog. */
window.FB = window.FB || {};

(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  const PAN = 48; // screen px per keypress

  function gameVisible() { return !$('game').classList.contains('hidden'); }
  function eventOpen() {
    // A character sheet opened from an event owns keyboard input until Back.
    return !$('eventmodal').classList.contains('hidden') && !genOpen();
  }
  function genOpen() { return !$('genmodal').classList.contains('hidden'); }
  /* While the dialog itself holds the focus its scroll region is not a focus
     ancestor, so the browser scrolls nothing. Returns whether the key scrolls. */
  function scrollModal(key) {
    const body = $('gm-body');
    const region = [body].concat(Array.from(body.querySelectorAll('[data-modal-scroll]'))).find(function (node) {
      return node.scrollHeight > node.clientHeight + 1 && getComputedStyle(node).overflowY !== 'visible';
    });
    if (!region) return false;
    const page = Math.max(40, region.clientHeight - 40);
    const step = { ArrowUp:-40, ArrowDown:40, PageUp:-page, PageDown:page,
      Home:-region.scrollHeight, End:region.scrollHeight }[key];
    if (!step) return false;
    region.scrollTop += step;
    return true;
  }
  function travelOpen() {
    return FB.ui && FB.ui.travelPickerOpen && FB.ui.travelPickerOpen();
  }
  function raidOpen() {
    return FB.ui && FB.ui.raidPickerOpen && FB.ui.raidPickerOpen();
  }
  function warOpen() {
    return FB.ui && FB.ui.warPickerOpen && FB.ui.warPickerOpen();
  }

  function clickNth(sel, n) {
    const nodes = document.querySelectorAll(sel);
    const visibleModalActions = sel.indexOf('#gm-body') === 0;
    const btns = visibleModalActions
      ? Array.prototype.filter.call(nodes, function (node) {
        return !node.hidden && node.getClientRects().length > 0;
      })
      : nodes;
    if (n >= 0 && n < btns.length && !btns[n].disabled) btns[n].click();
  }

  function modalFocusable() {
    const modal = $('genmodal');
    if (!modal) return [];
    const nodes = modal.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]), ' +
      'select:not([disabled]), textarea:not([disabled]), ' +
      '[tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (node) {
      return !node.hidden && node.getClientRects().length > 0;
    });
  }

  function containModalTab(e) {
    const modal = $('genmodal');
    const controls = modalFocusable();
    if (!controls.length) {
      e.preventDefault();
      return;
    }
    const first = controls[0], last = controls[controls.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === modal ||
        !modal.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || active === modal ||
        !modal.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  function eventFocusable() {
    const modal = $('eventmodal');
    if (!modal) return [];
    const nodes = modal.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), ' +
      '[tabindex]:not([tabindex="-1"])');
    return Array.prototype.filter.call(nodes, function (node) {
      return !node.hidden && node.getClientRects().length > 0;
    });
  }

  function containEventTab(e) {
    const modal = $('eventmodal');
    const controls = eventFocusable();
    if (!controls.length) {
      e.preventDefault();
      return;
    }
    const first = controls[0], last = controls[controls.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === modal ||
        !modal.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || active === modal ||
        !modal.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  }

  function centerProvince() {
    const M = FB.map;
    if (!M || !M.canvas || !FB.world) return null;
    const wx = M.viewX + M.canvas.width / 2 / M.zoom;
    const wy = M.viewY + M.canvas.height / 2 / M.zoom;
    // the county drawn at the centre, through the map's edge shift
    return M.countyAt ? M.countyAt(wx, wy) : FB.provinceAtGrid(wx, wy);
  }

  function currentPid() {
    if (FB.game && FB.game.pickMode && FB.game.pending && FB.game.pending.provinceId) {
      return FB.game.pending.provinceId;
    }
    if (FB.map && FB.map.selected) return FB.map.selected;
    if (FB.state) return FB.state.player.provinceId;
    const pr = centerProvince();
    return pr ? pr.id : null;
  }

  /* Shift+arrow: hop to the adjacent province that best matches the direction */
  function moveSelection(dx, dy) {
    const pid = currentPid();
    if (!pid || !FB.world) return;
    const cur = FB.world.byId[pid];
    if (!cur) return;
    let best = null, bs = 0.3;
    for (const nb in (FB.world.adj[pid] || {})) {
      const p2 = FB.world.byId[nb];
      if (!p2 || p2.wasteland) continue;
      const vx = p2.cx - cur.cx, vy = p2.cy - cur.cy;
      const len = Math.hypot(vx, vy) || 1;
      const dot = (vx * dx + vy * dy) / len;
      if (dot > bs) { bs = dot; best = p2; }
    }
    if (best) {
      if (FB.map.onTap) FB.map.onTap(best);
      FB.map.centerOn(best.id, FB.map.zoom);
    }
  }

  const heldEventKeys = {};
  function guardedOutcomeOpen() {
    return FB.ui.guardedOutcomeOpen && FB.ui.guardedOutcomeOpen();
  }
  document.addEventListener('keyup', function (e) {
    const epoch = heldEventKeys[e.code || e.key];
    delete heldEventKeys[e.code || e.key];
    if ((eventOpen() || guardedOutcomeOpen()) && epoch !== undefined && epoch !== (FB.ui.eventInputEpoch || 0)) {
      e.preventDefault(); e.stopImmediatePropagation();
    }
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const k = e.key;
    const keyId = e.code || k;
    if (heldEventKeys[keyId] === undefined) heldEventKeys[keyId] = FB.ui.eventInputEpoch || 0;
    /* 1-9 hotkeys by PHYSICAL key (number row or numpad, any layout, any
       NumLock state); UI sections and the generated marriage-match shortlist. */
    let digit = 0;
    if (e.code && e.code.length === 6 && e.code.indexOf('Digit') === 0) digit = +e.code.charAt(5) || 0;
    else if (e.code && e.code.length === 7 && e.code.indexOf('Numpad') === 0) digit = +e.code.charAt(6) || 0;
    if (!digit && k >= '1' && k <= '9') digit = +k;
    const actionKey = 'qweasdzxc'.indexOf(String(k).toLowerCase());
    const slot = actionKey < 0 ? -1 : actionKey + (e.shiftKey ? 9 : 0);
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) {
      if (k === 'Tab' && (genOpen() || eventOpen())) {
        if (genOpen()) containModalTab(e); else containEventTab(e);
        return;
      }
      if (k === 'Enter' && t.id === 'cg-name') { e.preventDefault(); $('btn-cg-start').click(); }
      if (k === 'Enter' && t.id === 'ev-name') { e.preventDefault(); clickNth('#ev-options .evopt', 0); return; }
      if (k === 'Escape' && genOpen()) {
        e.preventDefault();
        if (FB.ui.backModal) FB.ui.backModal();
        else FB.ui.closeModal();
        return;
      }
      /* Text fields and native selects own typing; checkboxes and radios
         still allow the modal's section and action shortcuts. */
      const checkable = t.tagName === 'INPUT' &&
        (t.type === 'checkbox' || t.type === 'radio');
      if (!checkable) return;
    }
    // Read-only disclosures keep native activation while a newly rendered
    // choice or outcome is guarded against accidental decisions.
    if ((eventOpen() || guardedOutcomeOpen()) && (k === 'Enter' || k === ' ') &&
        t && t.closest('.event-details-button, .settcard-info, .event-duty-help-anchor')) return;
    if ((eventOpen() || guardedOutcomeOpen()) && (slot >= 0 || k === 'Enter' || k === ' ')) {
      if (e.repeat || heldEventKeys[keyId] !== (FB.ui.eventInputEpoch || 0) || (FB.ui.eventInputGuarded && FB.ui.eventInputGuarded())) {
        e.preventDefault(); return;
      }
    }
    const onButton = t && t.tagName === 'BUTTON';

    /* ---- event modal first: it demands a choice ---- */
    if (eventOpen()) {
      if (k === 'Escape' && FB.ui.cancelEventConfirmation && FB.ui.cancelEventConfirmation()) e.preventDefault();
      else if (k === 'Tab') containEventTab(e);
      else if (slot >= 0) { e.preventDefault(); clickNth('#ev-options .evopt', slot); }
      return; // Enter/Space act natively on the focused control
    }

    /* ---- generic dialog (menu, war targets, heirs, saves...) ---- */
    if (genOpen()) {
      if (k === 'Escape') {
        e.preventDefault();
        if (FB.ui.backModal) FB.ui.backModal();
        else FB.ui.closeModal();
        return;
      }
      if (k === 'Tab') {
        containModalTab(e);
        return;
      }
      if (t === $('genmodal') && scrollModal(k)) { e.preventDefault(); return; }
      if (digit && !e.shiftKey) {
        if (FB.ui.runModalShortcut('match', digit - 1, !e.repeat)) { e.preventDefault(); return; }
        if (FB.ui.runModalShortcut('section', digit - 1, !e.repeat)) { e.preventDefault(); return; }
      } else if (slot >= 0) {
        if (FB.ui.runModalShortcut('action', slot, !e.repeat)) { e.preventDefault(); return; }
      }
      if (FB.ui && FB.ui.modalHotkeyClose && FB.ui.modalHotkeyClose(k, e.shiftKey)) {
        e.preventDefault();
        FB.ui.closeModal();
      }
      return;
    }

    /* ---- full-screen menus without the map ---- */
    if (!gameVisible()) {
      if (k === 'Escape') {
        if (!$('newgame').classList.contains('hidden')) $('btn-ng-back').click();
        else if (!$('chargen').classList.contains('hidden')) $('btn-cg-back').click();
      }
      return;
    }

    if (travelOpen()) {
      if (k === 'Escape') {
        e.preventDefault();
        FB.ui.cancelTravelPicker();
        return;
      }
      if (k === ' ' || k === 'e' || k === 'E' || k === 'f' || k === 'F') {
        e.preventDefault();
        return;
      }
    }

    if (raidOpen()) {
      if (k === 'Escape') {
        e.preventDefault();
        FB.ui.closeRaidMapPicker(false);
        return;
      }
      if (k === ' ' || k === 'e' || k === 'E' || k === 'f' || k === 'F') {
        e.preventDefault();
        return;
      }
    }

    if (warOpen()) {
      if (k === 'Escape') {
        e.preventDefault();
        FB.ui.closeWarMapPicker(false);
        return;
      }
      if (k === ' ' || k === 'e' || k === 'E' || k === 'f' || k === 'F') {
        e.preventDefault();
        return;
      }
    }

    if (FB.game && FB.game.pickMode && k === 'Escape') { $('btn-pick-back').click(); return; }

    /* The open Map filters panel takes the letter grid for its views and
       layers, ahead of Deeds, Network and the pause key. */
    if (FB.state && !travelOpen() && !raidOpen() && !warOpen() && FB.ui.runMapFilterShortcut &&
        FB.ui.runMapFilterShortcut(slot, !e.repeat)) {
      e.preventDefault();
      return;
    }

    /* Deeds uses stable number keys for its sections, then a compact letter
       grid for actions in the active section. List entries have no shortcuts. */
    const deedsActive = FB.state && $('tab-actions').classList.contains('active');
    if (!travelOpen() && !raidOpen() && !warOpen() &&
        !(FB.game && FB.game.pickMode) && deedsActive) {
      if (digit) {
        e.preventDefault();
        if (!e.repeat && FB.ui && FB.ui.activateDeedSection) {
          if (!e.shiftKey) FB.ui.activateDeedSection(digit - 1);
        }
        return;
      }
      if (FB.ui && FB.ui.runDeedItemShortcut &&
          FB.ui.runDeedItemShortcut(k, !e.repeat, e.shiftKey)) {
        e.preventDefault();
        return;
      }
    }

    /* Network mirrors Deeds: digits select its six sections and the local
       letter grid activates visible controls in the selected section. */
    const networkActive = FB.state &&
      $('tab-network').classList.contains('active');
    if (!travelOpen() && !raidOpen() && !warOpen() &&
        !(FB.game && FB.game.pickMode) && networkActive) {
      if (digit) {
        e.preventDefault();
        if (!e.repeat && FB.ui && FB.ui.activateNetworkSection) {
          if (!e.shiftKey) FB.ui.activateNetworkSection(digit - 1);
        }
        return;
      }
      if (FB.ui && FB.ui.runNetworkItemShortcut &&
          FB.ui.runNetworkItemShortcut(k, !e.repeat, e.shiftKey)) {
        e.preventDefault();
        return;
      }
    }

    /* User bindings are semantic deed/focus targets. Digits never enter this
       path; modal section/action navigation has already consumed its keys. */
    if (!travelOpen() && !raidOpen() && !warOpen() &&
        !(FB.game && FB.game.pickMode) &&
        !e.shiftKey && !e.repeat && FB.ui && FB.ui.runActionShortcut &&
        FB.ui.runActionShortcut(k)) {
      e.preventDefault();
      return;
    }

    /* ---- map & game keys ---- */
    const M = FB.map;
    if (!M || !M.canvas) return;
    switch (k) {
      case 'ArrowUp':
        e.preventDefault();
        if (e.shiftKey) moveSelection(0, -1); else M.panBy(0, -PAN);
        return;
      case 'ArrowDown':
        e.preventDefault();
        if (e.shiftKey) moveSelection(0, 1); else M.panBy(0, PAN);
        return;
      case 'ArrowLeft':
        e.preventDefault();
        if (e.shiftKey) moveSelection(-1, 0); else M.panBy(-PAN, 0);
        return;
      case 'ArrowRight':
        e.preventDefault();
        if (e.shiftKey) moveSelection(1, 0); else M.panBy(PAN, 0);
        return;
      case 't': case 'T': if (FB.state) FB.ui.showTab('char', { reuse:true }); return;
      case 'g': case 'G': if (FB.state) FB.ui.showTab('family', { reuse:true }); return;
      case 'b': case 'B': if (FB.state) FB.ui.showTab('actions', { reuse:true }); return;
      case 'y': case 'Y': if (FB.state) FB.ui.showTab('prov', { reuse:true }); return;
      case 'n': case 'N': if (FB.state) FB.ui.showTab('network', { reuse:true }); return;
      case 'u': case 'U': if (FB.state) FB.ui.showTab('log', { reuse:true }); return;
      case '+': case '=':
        e.preventDefault();
        if (FB.state) FB.game.setSpeed(1); else M.glideIn();
        return;
      case '-': case '_':
        e.preventDefault();
        if (FB.state) FB.game.setSpeed(-1); else M.glideOut();
        return;
      case 'PageUp': e.preventDefault(); M.glideIn(); return;
      case 'PageDown': e.preventDefault(); M.glideOut(); return;
      case 'v': case 'V':
        if (FB.state && !FB.ui.eventsBusy()) FB.ui.showAutoResolve();
        return;
      case 'h': case 'H': case 'Home':
        M.centerHome();
        return;
      case 'r': case 'R':
        if (FB.state && FB.ui.toggleMapFilterOverlay && !FB.ui.eventsBusy()) {
          e.preventDefault();
          FB.ui.toggleMapFilterOverlay();
        }
        return;
      case 'Enter': {
        if (onButton) return; // let the focused button click natively
        const pr = centerProvince();
        if (pr && M.onTap) M.onTap(pr);
        return;
      }
      case ' ':
        if (onButton) return; // native button activation
        e.preventDefault();
        if (e.repeat) return; // a held key must not flicker pause
        if (FB.state && !FB.ui.eventsBusy()) FB.game.togglePause();
        return;
      case 'e': case 'E':
        e.preventDefault();
        if (e.repeat) return;
        if (FB.state && !FB.ui.eventsBusy()) FB.game.togglePause();
        return;
      case 'f': case 'F':
        e.preventDefault();
        // hold-to-fast-forward: key auto-repeat keeps skipping ahead (unlike the
        // Space/E pause toggles, a repeated one-way skip is harmless and useful).
        if (FB.state && !FB.ui.eventsBusy() && !FB.game.fastForwarding) {
          FB.game.setPaused(true);
          FB.game.skipAhead();
        }
        return;
      case '?': case '/':
        if (FB.state && FB.ui.toggleFindOverlay && !FB.ui.eventsBusy()) {
          e.preventDefault();
          FB.ui.toggleFindOverlay();
        }
        return;
      case '[': if (FB.state) FB.ui.cycleTab(-1); return;
      case ']': if (FB.state) FB.ui.cycleTab(1); return;
      case 'Escape': case 'm': case 'M':
        if (FB.state && k === 'Escape' && FB.ui.isMapFilterOverlayOpen && FB.ui.isMapFilterOverlayOpen()) {
          FB.ui.setMapFilterOverlay(false);
          return;
        }
        if (FB.state && k === 'Escape' && FB.ui.isFindOverlayOpen && FB.ui.isFindOverlayOpen()) {
          FB.ui.setFindOverlay(false);
          return;
        }
        if (FB.state && k === 'Escape' && FB.ui.isMusicOverlayOpen && FB.ui.isMusicOverlayOpen()) {
          FB.ui.setMusicOverlay(false);
          return;
        }
        if (FB.state && k === 'Escape' && FB.selectedArmy && FB.selectedArmy(FB.state)) {
          FB.selectArmy(null); // let go of the host before the menu
          if (FB.map) FB.map.request();
          return;
        }
        if (FB.state) FB.ui.showMenu();
        return;
      default:
        return;
    }
  });
})();
