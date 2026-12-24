UI/UX standard

This is the normative standard for every player-facing surface: title and setup screens, retained panels, cards, lists, pickers, dialogs, reviews, events and outcomes, tooltips, disclosures and navigation flows. Read it in full before any UI/UX work. It is deliberately short; it states rules, not feature history.

Where things are documented

This file owns the shared rules and the list of shared building blocks. When a rule here conflicts with older wording anywhere else, this file wins; fix the older wording.

docs/designs/ui.md describes the UI shell surface by surface: the ui_* script split, title and setup, top bar, the six panels, the map HUD, the generic modal engine, tooltip mechanics, keyboard layers, compact layout, Settings and the other system sheets.

Feature presentation belongs to the owning system design doc, in a section labelled Presentation (for example abbeys.md, stories.md, mobile-command.md). Record there which surface hosts the feature, what its cards and reviews show, and which stable data-* selectors tests use. Do not repeat the rules of this standard in a feature section; say what is specific to the feature. Do not add feature paragraphs to ui.md or to this file.

Change this file only when a rule shared by more than one feature changes; when the rule changes shared code or CSS, change them together.

Checklist for a new or changed feature

1. Pick the host surface. Reuse an existing panel section, Deeds section, sheet or story card. Add no new modal type, navigation stack, stylesheet family or distribution- or device-specific layout unless the feature truly cannot fit, and then document the new shared pattern here.
2. Build from the shared blocks listed below. Do not hand-write markup that an existing helper renders, and do not restyle a shared block from feature CSS; feature CSS sets placement and width only.
3. Put on the face, at first glance: what it is, its current state, and the numbers needed to act (amount or capacity, progress, immediate cost, benefit, duration or commitment, deadline, material risk) plus the first actionable blocker.
4. Put supporting explanation (formulas, background rules, scope audits, full requirement lists, replacement consequences) behind the shared Details tooltip and compact ? disclosure, attached to the narrowest owning element.
5. Show every named person with a portrait and identity, linked to the standard character sheet.
6. Separate review from commitment. Browsing, opening and cancelling are free. The committing action is a full-width action card; confirmation rechecks the quote and a stale quote changes nothing.
7. Preserve view state on every return path: Back, Escape, browser or mobile Back, Close, Not now and outcome Continue restore scroll, filters, selections, expanded Details and the originating focus.
8. Keep it keyboard-playable and touch-safe: native controls, visible focus, 44px minimum targets, wrapped labels, no hover-only information.
9. Route every string through FB.T or FB.TC (or structured display fields and FB.msg descriptors); never save rendered text.
10. Keep presentation pure: rendering, previews and filters consume no seeded RNG, create no records and write nothing to the save. UI view state is in memory only.
11. Author regression coverage for the observable behavior, including a nonzero scroll offset on return paths and both tooltip modes when Details are added (see docs/agents/testing.md; CI runs the tests).
12. Record the feature's presentation in the owning system doc's Presentation section.

Shared building blocks

Shared internals live in js/ui_misc.js on FB.ui._shared (SH) and on FB.ui (UI). Reuse these; search the file for the name.

Review fact card: SH.reviewFactsCard(title, bodyHtml, attrs) renders a Governance-style card (governance-card review-fact-card) holding label/value rows and an optional warning note for the first blocker or a permanent risk.

Label/value rows: SH.kv(label, valueHtml) translates its label; SH.rawKv(label, valueHtml) expects an already translated label. Both render .kv. Neither omits empty values: the caller must skip a row whose value is absent.

Person rows: SH.reviewPersonHtml(person, role, id) renders a portrait row (a button that opens the character sheet when given an id); SH.reviewPeopleHtml(rows) wraps several. Assignment pickers use UI.personAssignmentCard(opts). Panels use the character row and UI.charCardHtml. UI.openModal paints the portraits of reviewPersonHtml and foldHtml rows itself. Paint every other portrait after insertion with FB.faceTag and FB.paintFaces.

Action cards: SH.reviewActionCardHtml(opts) renders one full-width action card with its short cost, state or first blocker on the face and its audit in Details; SH.reviewActionsHtml(cards) groups them in .modal-body-actions. Cards placed directly in a sheet or fact card keep the same 8px gap from each other through css/style.css, so add no local margins. A disabled card stays focusable and carries its Details, which is the required cost-disclosure wrapper.

Closed rows have one look everywhere: dimmed, with what the row still needs on its face in the helper color. A row that cannot be used is disabled or aria-disabled; a row that is closed but still opens its requirements passes closed:true (class is-closed). Add no dashed border, colored border or local opacity. Pass warn:true only for a real risk of an action the player can take, such as a permanent or losing choice; the helper never draws amber on a closed row. When every row of a list shares one risk or refusal, say it once above the rows.

File pickers: SH.filePickerHtml(opts) renders a button in the game's style with a line that names the chosen file, and keeps the real file input out of sight under its own id; call SH.bindFilePickers(root) after opening the sheet. Never show the browser's own file control.

Rows that open in place: SH.foldHtml(opts) renders one entry of a long list as a row with its state and first blocker, whose body opens below it, or with group:true a section heading with a count. SH.bindFolds(root, onToggle) wires them and SH.openFolds(root) lists the open ones, which the sheet keeps for its return paths. In such a list say a refusal or fact that every entry shares once above the rows, start the entries the player can act on open unless they are alternatives to choose between, and let a search or filter show its matches.

Interaction cards: UI.interactionCardHtml(model), SH.wireInteractionCard(model, handler) and UI.interactionActionRow for character and realm interactions. An interaction row is a native button with a stable id; its face shows only the primary label (and the desktop key hint), an unavailable row shows its blocking reason, and activation routes to a confirmation that revalidates.

Asset cards: SH.assetCard for owned buildings, items and similar assets with a settcard Details disclosure. Their detailed views use the render-only UI.assetEffectSummary: the mechanical consequence first, a short unlabeled context line only when place or population matters, setup and ongoing costs on one line, unusual transfer or ending rules on one muted final line. Omit owner rows, empty costs and generic no-expiry statements. Callers pass live values; the renderer escapes them and creates no record or mutation path.

Person pickers: tutors, workers, retainers, officers and similar assignments use UI.personAssignmentCard. The native-button face keeps the candidate and a concise assigned, eligible or unavailable state; eligibility, expected benefit, cost or pay, present occupation, Standing and any replacement consequence go in Details. Each picker keeps its own eligibility and assignment mechanic.

Standing: counterpart sheets use the shared Standing presentation (clamped signed value, the Hostile, Guarded, Neutral, Favorable or Warm band, the shared colors). A ruler resolves through the realm target so every surface shows the same value. Interaction cards start with Standing and commitments rather than repeating identity.

Form rows: SH.formRow(opts) renders one labelled field: an already translated label above a full-width control, tied to it by for and id, with optional hint and error lines below it. SH.formRowsHtml(rows) wraps a form's rows; a short row may share a line with another short row on wide screens and stacks on narrow ones. Every form field (selects, searches, terms, numbers) uses these rows instead of its own label, grid or spacing markup. The caller keeps its native control; the row owns only placement. A live form keeps empty hint and error slots (hintSlot, errorSlot) and fills them in place so the layout does not jump, and the control's aria-describedby names those lines.

Number steppers: a whole-number field uses SH.stepperControl(opts) as its form row's control: the native number field between minus and plus buttons of at least 44px, named from the row's label, bound after rendering with SH.bindFormSteppers(root). Do not build separate increment buttons or a custom spinner. The buttons step within min and max, then fire input and change on the field so its owner reacts as to typing. Typing stays free, so the owner validates the value and reports a problem in the row's error line.

Large lists: SH.largeListSurfaceHtml, SH.initLargeListSurface and SH.largeListRowAttrs.

Story cards and sheets: UI.showStorySheet and the Deeds story card (see stories.md) for any story-driven decision.

Modals: UI.openModal(title, bodyHtml, opts) with historyView, historyBack, historyBackRender, replaceView, titleDetailsHtml, modalClass, returnFocus and noHotkeys. normalizeModalFooter builds the footer; do not build your own.

Details disclosure: the settcard-info ? button with a hidden settcard-details body, bound by SH.bindCardInfoToggles (openModal binds it automatically). The layout switch is SH.eventChoiceUsesDisclosure() in JS and the matching media query in css/style.css. The .settcard-actions holder beside an action button contains only the ?, and both are hidden where Details open in the tooltip, so the button uses the full width.

Text and numbers: FB.T and FB.TC for chrome, FB.money or the {money:x} token for money, FB.signedNumber (js/i18n.js) for a change with its sign, SH.signedNumber for the same rounded to a whole number, the standing helpers for standing, UI.toast and UI.toastMessage for notices.

Players see one minus sign, − (U+2212), never a hyphen before a number. FB.T, FB.TC, data text and messages write it for every {token} themselves, and the fact rows write it for a value that starts with one. HTML put together by hand passes the number through FB.signedNumber, or FB.minusSigns when it needs no plus.

Wording: describe the thing as the person playing sees it. Words from the code stay out of player text, such as declared, canonical, scoped, bounded, authored, playable, simulation and profile. Say what someone gains, pays or needs, and who decides.

Known duplication to avoid extending: several local money wrappers, the ? button markup copied into five helpers, two collapsible toggle classes (actiongroup-toggle and large-list-section-toggle) and per-feature outcome Continue code. Use the canonical helper above; when you touch one of these, prefer converging on it.

Visual language

The shared stylesheet owns the visual language; components own layout and behavior. Use the custom properties at the top of css/style.css instead of new hex values.

Text: warm ivory --main-text-color on dark parchment, Georgia or the system serif. The body root is 16px; modal and card body copy is 14px with 1.4 line height.

Labels and context: --helper-text-color, --ui-label-size (13px, 14px on compact layouts), normal weight, sentence case.

Values and stats: ivory, bold, tabular digits, --ui-value-size (15px, 16px on compact layouts). Keep label, value, unit and period together.

Headings and interaction accents: gold --ui-accent-color. Section headings 16px bold; modal headings 20px. Links and section toggles are gold; action buttons use ivory text with a gold interaction border.

Meaning colors: benefit --ui-positive-color (green), risk --ui-warning-color (amber), danger --ui-danger-color (rose). Color never carries meaning alone: pair it with text, a signed value, a shape or an icon. Anything a canvas (map, chamber, chart) conveys is repeated in text or controls on the same sheet for keyboard, touch, screen-reader and color-vision access.

Surfaces: --ui-surface-color for sheets and section bodies, --ui-card-color for raised cards, one quiet --ui-border-color border where a boundary is needed, 8px corners. No gradients or transparency on section backgrounds. Selection uses a gold border and a subtle background, not an extra box.

Spacing: --ui-space-small (4px) within a fact, --ui-space-row (8px) between related rows and controls, --ui-space-card (12px) for card padding and between cards, --ui-space-section (16px) between sections. The last button or card of a sheet keeps 12px above the footer, and text, facts and cards placed straight in a sheet keep 12px from the buttons and lists beside them, both from css/style.css; extend the shared rule there instead of adding a local margin. Ordinary stat rows use 6px vertical padding and a 12px column gap.

Neutral text has two roles, ivory main text and parchment helper text, kept distinct from the gold accent and the meaning colors; the player can adjust both in Settings, so use the custom properties rather than fixed colors.

The player also sets the size of all text in Settings (Text size, 80% to 150%). Write every text size as calc(14px * var(--text-scale)) or use --ui-label-size and --ui-value-size, never as a bare pixel value; an icon in a button of a fixed size may keep one. Form fields on touch layouts use --text-scale-fields, which never goes below 1, since iOS zooms the page to a field under 16px. Give boxes that hold text a min-height instead of a height. Text drawn on the map multiplies its size by FB.map.labelScale().

Readability is a layout budget. Wrap text rather than shrink it; compact layouts keep or increase sizes. Action buttons never flex-shrink their text out of their borders.

Desktop scroll containers use the shared narrow bronze thumb on a transparent track, and modal scroll bodies keep a small gutter before it and a few pixels on the left, so the border and focus ring of a control at the edge are not cut off; touch devices keep native overlay scrolling.

Desktop rows put short facts in aligned label/value columns; a fact with an explanatory value takes a full-width stacked row. Narrow and short layouts stack the label above the value without horizontal overflow.

Writing on screen

No all-caps text, uppercase transforms, small caps or decorative letter spacing. Author labels in sentence case; keep proper names, Roman numerals and literal key names.

Labels are concise nouns; actions are verbs. A separate label has no trailing colon; inline facts read Label: value.

Show units and periods explicitly (120 men, 6 each season, 30 days) and current/maximum for capacity. Use the shared money and number helpers; never invent a formatter or show raw internal ids, internal ledger terms or unexplained scales. Explain abbreviations.

Numbers: gameplay quantities (troops, population, opinion, Standing, prestige, piety, distances, percentages) display as whole numbers. Decimals appear only in finance where a fraction aids understanding (interest, per-season rates), at most 2 places. A value shown on several surfaces comes from one shared projection so they never disagree.

Dates: show calendar dates for deadlines and durations in days or seasons, never internal turn or tick indexes.

Chips: one short fact per chip, sized for a single line in a narrow card. Wrap whole chips between rows; never turn a chip into a paragraph or truncate a number.

Political rank and relationship words inside localized strings use the lexicon placeholders rather than hard-coded titles.

Omit a label/value row whose value is absent or blank, with its spacing and divider, and never render an orphan label or empty section header. Zero, negative and false values are real values and stay. Keep empty-state messages that explain an actionable situation. Use one divider at a boundary.

Use the established player-facing name for a stat everywhere (for example Popular support), even when internal keys differ.

Do not repeat generic instructions such as Review requirements where the action already says what it does. Narrative event prose, Guide pages and empty states remain readable primary content.

Card face and details

Each card, row and section shows its critical facts on the face: identity, state, and the numbers and blocker the player acts on. Never bury these in muted prose, clip them, or require a tooltip to discover them.

Supporting explanation goes in the shared Details path, never as permanent copy beneath a title or control: explanatory prose, instructions, ownership and scope audits, calculations, repeated rules and long prerequisite lists. An explanation may also mention a visible fact, but the fact stays visible.

One convention per layout, never both. On roomy fine-pointer layouts (fine pointer, wider than 1100px, taller than 520px) Details open in the shared #tooltip side panel on hover and keyboard focus; the pointer can move into the tooltip without closing it. On touch, tablet-width and short layouts the hover tooltip never opens and a visible, enabled ? control of at least 44px toggles the same content inline. A tooltip request is incomplete until both modes work; a desktop-only tooltip is a bug.

Attach help to the narrowest element that owns it: an action button for that action, a list subheader for help shared by its items, a section subheader for that section. Use the modal title (titleDetailsHtml) only for help about the whole sheet. Split help with different scopes rather than collecting it in a title tooltip.

Tooltips use Georgia at 14px for primary copy and 13px for supporting copy, with gold headings, green benefits, rose danger and helper-colored context. Cost rows keep each label beside its value, with an 8px gap before requirement or confirmation text. Tooltips never cover their own anchor or the modal footer, keep 8px viewport margins and scroll internally when tall, and clear when the layout switches to disclosure mode. While keyboard focus is on a card it owns that card's tooltip. Read-only disclosures stay operable while decision inputs are guarded. Never hide prose with CSS without the accessible disclosure, and never nest a button inside a button.

Temporary modifiers use the shared accessible chip: localized icon, name and remaining duration, with the same details on hover and on activation.

Decisions, reviews and outcomes

Every new or changed decision surface makes the choice clear at a glance: intended benefit, exact immediate cost, duration or minimum commitment, and material risk or replacement consequence, beside the action. Show the authoritative first blocker on the face of an unavailable action and every unmet requirement in its Details.

Reviews use the shared helpers, not stacked paragraphs: a fact card of label/value rows (destination, payer, cost, duration, commitment, consequences), portrait rows for named people, then full-width action cards. Background rules go to the title Details.

Gameplay actions in modals are full-width, left-aligned action cards stacked in .modal-body-actions, never narrow centered or footer buttons. Settings, saves and inline edits keep their compact controls. A filled button placed directly in a sheet is drawn as an action row by normalizeModalFooter; new sheets use the card helper.

The button that carries out a reviewed decision names the act in a few words (Repay in full, Order the audit, Join the community), never a bare Confirm, Commit or Confirm decision. When the row that opened the review already names the act, reuse its label; when it starts with Review, give the review its own act name.

Every action with a cost exposes its current itemized price through Details, including when disabled. The price is quoted at review and rechecked at confirmation; if anything changed, the review is replaced in place with the current terms and nothing is spent. Distinguish payers explicitly (household purse, public treasury, institution) whenever more than one exists.

Separate proposal, consent and commitment when they are separate decisions. Never imply a result the game does not guarantee (another party's consent, a payment, a membership). A choice that grants a modifier or status shows its exact adverse terms before commitment, and the receipt afterwards is exact.

Visibility: content whose system is disabled in the campaign is omitted entirely (check FB.systemContentEnabled before building a preview or evaluating eligibility); there is no locked card for a disabled system. Content whose own requirements are unmet stays visible and disabled with its first blocker, including a hard technology gate, which names the missing technology and links to it. Direct modal calls and mutations recheck availability. Requirement lists mark each condition met or not met in words as well as color.

Unlawful, destructive or irreversible acts get their own confirmation that states the consequences. A destructive confirmation (such as deleting a save) keeps its confirm action in the body, gives Back the initial focus and has no positional shortcuts.

Launchers and list rows do no expensive eligibility work while rendering; evaluate on opening or confirmation. Pickers submit the canonical target context (ids from state), never a display label or list index.

Significant decisions end on an outcome view in the same sheet with one Continue action, headed Outcome. It leads with the settled result (no "Resolved: choice" line or empty "it goes well" prose) and keeps the participant portraits; result chips (actual gains, losses, costs and status changes) use the Details tooltip or disclosure rather than a chip row on the face. Continue, Escape and the first event number key acknowledge the result once and never repeat its effects. Time stays paused until acknowledgment, then follows the auto-resume preference. Automatic resolution keeps Chronicle receipts without an extra interruption. Outcome sheets never suppress result toasts. Do not add a second result screen after an existing investiture, battle, birth, death or Estates result.

Decision inputs are guarded for a short interval after an event, confirmation or outcome appears (EVENT_INPUT_GUARD_MS in ui_modals.js), and a pointer gesture that began before the transition cannot select. Read-only disclosures (Details, ?) are never guarded. Event choice faces carry the label and flavor; their stakes use Details.

Dialogs whose first choice must be deliberate focus the dialog container on entry instead of preselecting a choice. Other screens without a return target focus their first visible editable field or enabled button. UI.openModal does this itself: when that control lies below the fold or behind the footer the dialog takes the focus instead, and the arrow, Page Up, Page Down, Home and End keys scroll the sheet, so a feature needs noFocus only for a deliberate choice.

People

Whenever a surface refers to a specific character, show that character's portrait with their identity on the same surface, including the deceased. A named person is never text alone. Repeated references within one surface may share one portrait. Use the shared portrait rows and character summary; the portrait opens the standard character sheet, and returning restores the originating surface. Never generate a stand-in person for a missing historical identity; unnamed generated entrants without a character record may remain names.

Modal navigation and view state

Every modal has one bottom footer with exactly Back and Close, in that order, built by normalizeModalFooter. They share the .btn style, equal widths up to 200px and at least 52px height, and stay side by side at every width, wrapping their labels.

Back returns one real step: the retained preceding view or an explicit return renderer. Without one it is visible, disabled and grey. Close dismisses the whole dismissible stack in one action. Neither Back nor Close ever executes a purchase, confirmation or assignment. Close is disabled while a required decision cannot be dismissed; an event outcome may close through the same once-only acknowledgment as Continue.

Cancel and Not now are not footer labels. A legacy cancel button is normalized into Back or Close. Every other control (Confirm, Apply, Save, Rename, Continue) lives in the body next to its content. Never add a second footer, or a Close, Cancel or Back button in the body. The footer covers everything below its line, so no row of the list shows under it.

Every list to detail to return journey preserves the originating list position, filters, sort, pagination, search, selections, expanded Details and originating focus. This applies to visible Back, Escape, browser and mobile Back, Not now and outcome Continue. Prefer retained modal history (historyView) for read-only detail; use historyBackRender only when the parent must be rebuilt from current state (for example after a confirmed transaction), and then restore its scroll, Details and focus on the rebuilt view. If an action changes a list, restore view state and focus the nearest surviving row. Focus restoration must not scroll away from the saved position. A pending restoration does nothing if its view was closed or replaced.

Back is contextual: a sheet opened from a tooltip, card, requirement or action inside another sheet returns to that originating sheet, not to a catalogue root, and that origin survives navigation inside the destination. A sheet opened from another sheet joins the shared modal history rather than capturing its source separately, and returning to the source adds no duplicate history entry. Return context records only the originating view, never simulation state.

Root sheets keep Back disabled and Close enabled. Escape closes one step and closes a root sheet. Explicit Close and backdrop dismissal discard the whole flow's history. Closing a generic dialog restores its activating control. A pointer click activates a modal only if the gesture began in that rendered view.

Restore focus by stable identity: after a rebuild, focus the originating control by its semantic key (data-action-id, the chosen entity id), falling back to the nearest surviving entry. If the originating action became disabled, focus its focusable card; never enable a control just to restore focus.

Each UI state owns at most one same-document browser history entry, so device and browser Back unwind one state. Never touch the embedding page's history (itch iframe), and never make a gameplay decision undoable through Back.

Mark inner scroll regions with data-modal-scroll so history retains their position.

Lists

The shared large-list threshold is 12 rows per surface. Above it, each section shows every needs-attention row plus 5 routine rows and a Show all {count} control. Long lists offer search and All, Available and Unavailable (or feature-appropriate) filters; search and non-All filters show every match. Distinguish no records from no matches.

Order rows by priority, then their meaningful order and stable identity. A changing daily number never reorders otherwise equivalent rows. Hidden rows use the native hidden state and leave the accessibility tree.

List rows receive no number or letter shortcuts; they are reached with Tab, Enter and Space.

Sort toggles name the next action in their accessible label, keep the chosen mode for the session only and use stable tie-breaks. A row whose value is long gives it a full-width line rather than squeezing columns. Actionable cells look raised (card fill and border) so they are distinguishable from read-only text.

Sections and forms

Collapsible sections follow Deeds: one full-width gold toggle at least 44px high with 8px by 12px padding, one quiet border and an explicit caret. The expanded body uses spacing, not another nested frame. Preserve native keyboard behavior, aria-expanded, section shortcuts, scroll, focus and saved expansion state.

Section tab strips (such as Governance and Settings) are built with SH.sectionTabsHtml(prefix, label, sections, selectedId) and SH.bindSectionTabs(root, onSelect) in new sheets. They are keyboard tab lists that take a second row when large text or long names need it, scroll horizontally on compact layouts and never clip a label; only the section content scrolls while the sheet header and footer stay put, and Back restores the originating section. Option groups are labelled groups of native buttons using aria-pressed and the shared selected style. Toggles on the map HUD show their active state with the shared on style and aria-pressed.

Compact in-panel edits (such as renaming the house) use a small bordered icon button beside the value it changes, with a localized accessible name and tooltip; it grows to the 44px target on compact layouts and opens a modal form.

All native selects and text, search, number and multiline inputs use the shared field skin in css/style.css (the Market basket is the visual reference). Feature CSS controls placement and width only; never add another arrow, background, border palette or focus ring. Fields are at least 44px high and use 16px text on compact layouts to avoid iOS focus zoom. Keep native semantics, labels and mobile pickers. Checkboxes, radios and sliders keep their native form with the gold accent. Dropdown options stay short; explanation belongs below the control, not inside an option label.

Keyboard

The game is fully playable without a mouse on desktop. Every new control is reachable by Tab and activates with Enter or Space; modals focus their first control (or the container for deliberate decisions), and Tab wraps inside an open dialog.

Digits 1 to 9 select sections; QWE/ASD/ZXC, then Shift with the same letters, select the first eighteen section actions. Opt modal actions in with data-ui-action-hotkey and sections with data-ui-section-hotkey, then call UI.refreshModalShortcuts after rendering new actions; a CSS class alone grants no shortcut. Disabled actions keep their slot. Escape closes the top modal. Key hint badges label physical keys and are never localized; touch and compact layouts hide them. The panel-tab letters T, G, B, Y, N and U are reserved.

The active Deeds or Network section's first eighteen actions count as section actions and take the letter keys; information-only rows take none. Exceptions are deliberate and documented in ui.md: the marriage shortlist uses 1 to 4 for its displayed candidates, while destructive confirmations, entity pickers and the Work overview have no positional shortcuts.

Touch and compact layouts

Every target is at least 44px on touch and compact layouts; some shared controls are deliberately larger (the 52px modal footer). Every hover affordance has a tap and keyboard path, and interactive controls never live only inside hover content. Mobile actions align consistently and fit their card: one full-width primary action, then an explicit grid or stack for secondary actions rather than incidental inline wrapping. Disclosure controls match the height of their neighboring action family and get their own grid cell so they never overlap other content or the footer.

Layouts must work at 320 and 390 CSS pixels wide and inside the itch iframe. Do not infer device or distribution from screen size or host. Ordinary modals float above the bottom safe area with a complete rounded frame; only deliberate full-screen sheets meet the screen edge.

Localization

Route chrome through FB.T or FB.TC; static markup uses data-i18n, data-i18n-title and data-i18n-aria-label. Never build sentences from fragments, replace substrings inside mixed text, or put grammar in JS. Escape substitutions before inserting them into HTML. Layouts tolerate longer translations: no fixed-width label assumptions, and labels wrap inside their controls. Accessible names stay localized and meaningful; decorative icons are hidden from assistive technology. The pseudo-locale is the development check for expansion and missed routing.

Testing UI work

Author focused regression tests for observable UI behavior: the critical face facts, blockers, the review and confirmation sequence, stale-quote refusal, at least one return path restoring a nonzero scroll offset and focus, both Details modes when Details are added, and a compact viewport where layout changes. Prefer stable data-* selectors and record them in the feature's Presentation section. Execution follows docs/agents/testing.md.
