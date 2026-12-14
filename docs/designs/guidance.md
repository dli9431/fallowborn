New-player guidance in play

Purpose

A player who has entered a campaign should always be able to see what to work toward next and get there in one step. This document owns the in-play guidance surfaces. The first-time tips, the tutorial checklist and the tutorial events are described in docs/designs/ui.md (First-time player tips); story tracks, opening goals and ruler agendas in docs/designs/stories.md.

The current goal

The game shows at most one current goal. It is a pure projection of existing state (UI.currentGoal in js/ui_topbar.js): nothing is saved, no seeded randomness is consumed and no record is created. The sources are checked in this order and the first match wins:

1. tutorial: while the First steps checklist is active, its first unfinished step, read as Next: {step}. The Ruling a court track has no goal of its own, so a ruler's goal comes from the sources below.
2. opening: the first open goal of the player's opening profile, with its earnings or reserve progress (FB.openingGoals.current in js/story_opening_goals.js, which shares its progress text with the profile sheet). A goal that belongs to an office the player no longer holds is skipped.
3. agenda: the current stage of an open ruler agenda, with the stage's opening date while it waits.
4. rank: for a serf, Buy your freedom with the purse against the freedom price; otherwise Next rank: {title}, the next tier's title. The title is derived at most once per game day. A leader of a mobile following and a holder of a personal rank have no rank goal, as in the Deeds next-steps hint.
5. none: no goal is shown when no source applies, in observer mode, after the player's death and while choosing a place on the map.

Following the goal goes where it is advanced: the tutorial checklist in Deeds, the opening profile's or agenda's story sheet, the freedom review in Deeds (review_serf_tenure, or review_colonate for a colonus), or otherwise Deeds scrolled to its next-steps section hint.

Authors give a start a goal through the existing opening_profile and ruler_agenda story declarations (docs/MODDING.md); no new data format is involved, and a start without either still has its rank goal.

Act first, explain later

A first life opens on something to do, not on warnings. The first lesson points at a one-time deed (Go into town where it is usable), and the first outing of a tutorial life opens straight on the home settlement's activities, so the deed is one tap from its only decision; a Go to another settlement button on that sheet opens the usual list. The health warning waits for the first real loss of health instead of preceding the first deed, and the first event's result is left to its own outcome sheet or toast, with the goal line naming the next step, instead of a separate result lesson. docs/designs/ui.md (First-time player tips) has the full lesson sequence.

Presentation

The current goal is a full-width button, #goal-line, on the first row of the time controls (#timebtns), directly above Play: in the side column on wide layouts and in the fixed bottom bar on compact layouts, where the panels' bottom clearance grows while it shows (body class has-goal-line). On short phones this costs the panel about one row of height; the goal stays in the bar so it is never out of sight, and the portrait panel budget counts the goal row as its one allowed exception. It uses the shared .btn block with a gold border, a source icon (🧭 tutorial, 🎯 opening goal, 👑 agenda, ⬆️ rank), the goal in bold and its progress in helper text, wrapping rather than truncating, at least 44px high. Its accessible name reads Current goal: {goal}, with the progress as a second sentence. It hides with the time controls while a place is being picked. The button re-renders only when its text changes. Stable selectors: #goal-line and its data-goal-kind attribute (tutorial, opening, agenda or rank).

Telemetry

Following the goal line counts toward the use_goal system reach key. Checkpoints and entry endings report the current goal's source as goal_kind and the number of completed opening goals as goals_done. The first one-time deed of a campaign sends first-deed-done once, with the deed id and the active seconds it took, so time to first deed can be compared across versions; its marker is saved with the campaign's other activation markers. The opening lessons keep their hint-shown, hint-interacted and hint-dismissed events under their hint ids. docs/deployment.md lists every key.

Technology impact

None. The goal line presents existing goals and routes, and the opening changes only reorder lessons and shorten the first outing's navigation; none adds a capability or changes eligibility.
