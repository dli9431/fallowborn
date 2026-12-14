New-player guidance in play

Purpose

A player who has entered a campaign should always be able to see what to work toward next and get there in one step. This document owns the in-play guidance surfaces. The first-time tips, the tutorial checklist and the tutorial events are described in docs/designs/ui.md (First-time player tips); story tracks, opening goals and ruler agendas in docs/designs/stories.md.

The current goal

The game shows at most one current goal. It is a pure projection of existing state (UI.currentGoal in js/ui_topbar.js): nothing is saved, no seeded randomness is consumed and no record is created. The sources are checked in this order and the first match wins:

1. checklist: while the First steps checklist is active, its first unfinished step, read as Next: {step}. The Ruling a court track has no goal of its own, so a ruler's goal comes from the sources below.
2. opening: the first open goal of the player's opening profile, with its earnings or reserve progress (FB.openingGoals.current in js/story_opening_goals.js, which shares its progress text with the profile sheet). A goal that belongs to an office the player no longer holds is skipped.
3. agenda: the current stage of an open ruler agenda, with the stage's opening date while it waits.
4. rank: for a serf, Buy your freedom with the purse against the freedom price; otherwise Next rank: {title}, the next tier's title. The title is derived at most once per game day. A leader of a mobile following and a holder of a personal rank have no rank goal, as in the Deeds next-steps hint.
5. none: no goal is shown when no source applies, in observer mode, after the player's death and while choosing a place on the map.

Following the goal goes where it is advanced: the Daily Focus choice for the checklist's focus step, otherwise the tutorial checklist in Deeds, the opening profile's or agenda's story sheet, the freedom review in Deeds (review_serf_tenure, or review_colonate for a colonus), or otherwise Deeds scrolled to its next-steps section hint.

Authors give a start a goal through the existing opening_profile and ruler_agenda story declarations (docs/MODDING.md); no new data format is involved, and a start without either still has its rank goal.

Act first, explain later

A first life opens on something to do, not on warnings. The first lesson points at a one-time deed (Go into town where it is usable), and the first outing of a tutorial life opens straight on the home settlement's activities, so the deed is one tap from its only decision; a Go to another settlement button on that sheet opens the usual list. The health warning waits for the first real loss of health instead of preceding the first deed, and the first event's result is left to its own outcome sheet or toast, with the goal line naming the next step, instead of a separate result lesson. docs/designs/ui.md (First-time player tips) has the full lesson sequence.

The time loop

The game advances only while time runs, and each running day repeats the Daily Focus, so the loop is taught as part of First steps rather than in a separate lesson about Play. The checklist reads: complete a one-time deed, choose your Daily Focus, press Play to let the days flow, answer an event. Choosing any focus completes its step, the current one included, since keeping the default is a choice once the player has seen the list; the step also counts as done once days have flowed and an event was answered, so it never holds the checklist (or an older save) back. After the first deed one lesson lights the current focus row: choose the work you repeat every day, then press Play. The Play half needs no second lesson: the goal line, directly above Play, then reads Next: Press Play to let the days flow, and Play carries the beginner nudge dot until time first flows. Play already shows the chosen focus as its moving scene, so the two halves of the loop meet on one control. A player who presses Play before choosing a focus is not stopped; the checklist and goal line still ask for the focus.

What-now nudges

A young campaign that stalls gets one situational suggestion. A stall is either time paused on a clear screen (no event, sheet or lesson open, no place being picked) with no pointer or key input for 45 seconds, or 180 days run with no deed started and no focus chosen. The suggestion comes from data, FBDATA.stallNudges in data/actions.js (docs/MODDING.md, What-now nudges): an ordered rule list whose first rule with its conditions met and its target usable now is shown. The shipped rules, in order: low health suggests Rest and mend; a nearly empty purse (2 or less) suggests the field-work focus, then Work, training & enterprises; a checklist, opening or agenda goal suggests the goal line; an unmarried adult is pointed at Seek a match; then Go into town; then the rank goal on the goal line; and, only while paused, Play.

The nudges are bounded so they help a newcomer without nagging: each rule at most once per loaded campaign, at most three nudges per loaded campaign, two minutes of visible play between nudges, and only in a campaign's first 720 days. Nothing shows until the player's own first pointer or key input in the loaded campaign. Choosing a deed or focus restarts the drift count, and any input restarts the idle count. The layer is silent wherever first-time tips are: under Disable first-time tips, Disable guide hints (which Stop tips on a nudge sets) and on an install whose tips were grandfathered. The nudge memory is presentation only: it lives in the page, resets on load, saves nothing and consumes no seeded randomness.

Presentation

The current goal is a full-width button, #goal-line, on the first row of the time controls (#timebtns), directly above Play: in the side column on wide layouts and in the fixed bottom bar on compact layouts, where the panels' bottom clearance grows while it shows (body class has-goal-line). On short phones this costs the panel about one row of height; the goal stays in the bar so it is never out of sight, and the portrait panel budget counts the goal row as its one allowed exception. It uses the shared .btn block with a gold border, a source icon (🧭 checklist, 🎯 opening goal, 👑 agenda, ⬆️ rank), the goal in bold and its progress in helper text, wrapping rather than truncating, at least 44px high. Its accessible name reads Current goal: {goal}, with the progress as a second sentence. It hides with the time controls while a place is being picked. The button re-renders only when its text changes. Stable selectors: #goal-line and its data-goal-kind attribute (checklist, opening, agenda or rank).

The time-loop lesson is a shared first-time coachmark (hint id first-focus) on the current focus row ([data-focus-id]), with its Daily Focus section opened and scrolled into view; it shows only in a tutorial life whose focus is not yet chosen, and never to a profile that learned the retired separate Play lesson (first-time-flow). The Play nudge dot is the same gold dot as the tab nudges (#btn-endturn.nudge), shown in a tutorial life from the first chosen focus until time first flows, and hidden under Disable guide hints. Following the goal line on the focus step opens the focus section at the current focus.

A what-now nudge is a shared coachmark (the first-time tips layer in js/ui_misc.js) anchored to the control that acts on it, which it lights: the deed row ([data-action-id]) or focus row ([data-focus-id]) in Deeds, opened to its section and scrolled into view as deed lessons are; the goal line; or Play (#btn-endturn). It shows Got it and Stop tips. Using the lit control follows the nudge and closes it. Showing a nudge pauses time like any lesson, so a drift nudge never scrolls away under new days.

Telemetry

Following the goal line counts toward the use_goal system reach key. Checkpoints and entry endings report the current goal's source as goal_kind and the number of completed opening goals as goals_done. The first one-time deed of a campaign sends first-deed-done once, with the deed id and the active seconds it took, so time to first deed can be compared across versions; its marker is saved with the campaign's other activation markers. The time loop has two more campaign-once events with saved markers: first-focus-set when the player first chooses a Daily Focus (with the focus id), and first-play-pressed when time first flows (with fast_forward, and focus_chosen and deed_done saying whether the first focus and first deed came before it), each with its active seconds, so time to first focus and first Play, and whether players learn focus before Play, can be compared across versions. The opening lessons keep their hint-shown, hint-interacted and hint-dismissed events under their hint ids. A what-now nudge sends the same hint events with hint_kind nudge, hint_id nudge-{rule id}, nudge_id (the rule id) and nudge_trigger (paused or drift); a shown nudge counts toward the nudge_seen reach key and a followed one toward nudge_used. docs/deployment.md lists every key.

Technology impact

None. The goal line presents existing goals and routes, the opening changes only reorder lessons and shorten the first outing's navigation, the time-loop step teaches the existing focus and Play controls, and the what-now nudges only point at controls the player can already use; none adds a capability or changes eligibility.
