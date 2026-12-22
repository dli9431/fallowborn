Build, run, and test

There is no game build. The approved development-only Playwright harness lives under tests/e2e/ and may run the real committed index.html in headless Chromium from both file:// and its own local static server. It must not import game scripts as Node modules or introduce runtime dependencies into the game.

From tests/e2e/: npm ci installs the pinned test dependency graph. npx playwright install chromium installs the pinned local browser revision. npm run check runs the fast node --check syntax gate. npm run test:server runs the in-process server, offline-cache, and test-runner support regressions. npm run test:fast reruns preceding Chromium-served failures, or Chromium-served specs affected since that coverage slice's last successful tracked-worktree snapshot. Its successful baseline is reused by test:changed for the Chromium-served slice. npm run test:fast:all runs the full Chromium-served suite without advancing the Chromium-file, Firefox-served, or WebKit-served baseline. npm run test:changed automatically reruns preceding Playwright failures, or runs directly edited/new specs plus the boot and determinism runtime canaries in two slices: Chromium-served from the shared fast baseline, then the other three projects from their matrix baseline. npm run test:all runs the server regression and every configured browser project. npm run test:chromium runs the file and served-origin Chromium suite. npm test is an alias for npm run test:all.

When adding or updating a specification, register its shipped JS, data, and CSS inputs with dependsOnRuntime(__filename, [...]) from support/runtime-dependencies.js. Keep declarations focused; directory-wide declarations are reserved for intentional canaries such as boot and determinism. Import shared journeys directly from the relevant leaf module under support/game/ instead of recreating a common barrel module. These dependency edges are metadata for Playwright's changed-file analyzer only: test:fast uses the full graph, while test:changed bounds it to the whole-runtime canaries and directly changed test code. Never import or execute game scripts in Node. Baseline, line-ending, and helper-authoring details are documented in docs/TESTS.md.

Treat shared test helpers as fan-out boundaries. If behavior belongs to one locale, browser, viewport, or scenario, keep its setup in that specification or a leaf helper imported only by the affected specifications. Do not change support/game/navigation.js, the universal fixture, or the page contract to solve a scenario-local test unless their shared contract truly changed.

These commands are for owner-initiated local runs. AI coding agents must author or update relevant tests, but must not install test browsers or dependencies and must not execute npm run check, Playwright, the static-server regression, runtime verification, profiling, or any other command from the test harness on the local machine. Test execution happens in GitHub Actions instead (see Continuous integration below): agents may trigger those workflows and read their results, summaries, and artifacts. In the final user handoff, report the tests added and state whether and where they ran (for example "not run" or "CI run <id>: passed"). This is handoff-only status; never put it in a commit or merge message. Do not launch ad hoc shell browsers or servers outside this harness. Keep tests deterministic, bounded, and isolated in fresh browser contexts. Manual testing remains required for appearance, touch behavior, itch.io iframe behavior, real mobile browsers, and subjective game feel.

Do not write long multi-year simulation tests. A 20-year 476 campaign test took about 12 minutes and still failed, which proves nothing and blocks the suite. Advance at most one season (90 days) of daily simulation in a test, and only when the daily loop itself is the behavior under test. For annual or long-run rules, stage the dated state directly and call the yearly or boundary hook once or twice. Keep every test well inside the default 60-second timeout, and do not raise test.setTimeout to make a long journey fit. Multi-year stability belongs to targeted boundary tests, the CI season timing, and owner playthroughs, not browser journeys.

Continuous integration

Every browser shard must complete its Playwright invocation within 600 seconds, including test setup, hooks and teardown. Aim below 480 seconds to leave headroom. The shared workflow interrupts an over-budget invocation, retains available reports and fails the check. Split oversized independent proof groups or use scoped parallel groups only when every case has fresh isolated state. More shards cannot divide an ordinary sequential file. Passing assertions do not establish the shard budget, and increasing timeouts does not satisfy it.

CI test and measurement jobs use Node.js 24. The E2E workflow selects the official Playwright Noble image using the playwright-core version in the target lockfile. A host planning job lists the selected cases with the native Playwright shard filters. Only occupied shards start browser jobs. In groups mode the caller supplies one disjoint list of spec paths per shard, allowing measured durations to determine which files run together. An all-mode dispatch can restrict the browser cases by path while retaining the support checks. Discovery supplies empty blob reports for the other shard numbers, and the merged report checks the selected test and project identities. Each browser job installs the JavaScript package with npm ci and uses the browsers and system libraries already in the image. JavaScript actions use supported versions that declare the Node.js 24 runtime; changing setup-node's node-version alone does not update the action runtime.

GitHub Actions runs all tests; nothing runs on the owner's machine unless the owner starts it. .github/workflows/tests.yml runs on every push to main, dev, and 476, on pull requests, and by hand. Pushes to main and dev and pull requests run npm run check, npm run test:server, then the changed specs plus the boot and determinism canaries and the fixture guards whose inputs changed (the test:changed selection) across all four projects, sharded. A push to 476 runs only the regression gate's game-start check and the boot and determinism canaries, because 476 only advances to an integration commit whose complete suite already passed. A manual run can test any pushed branch or commit (target), choose mode=all or mode=specs with an exact specs list (append :line to select a test definition and its parameterized cases), a base commit, projects, shards, and a request_id that names the run. mode=rolling-all is the complete suite of the target (default the dispatch commit): after the regression gate it plans every discovered case with no changed-file selection and every spec's runtime dependencies registered, and runs timing-balanced batches on single browser workers with at most 16 browser jobs active, planning from the label's case-timings artifact (or the newest other label's) and uploading the measured durations after every run. -f workers=2 runs it with two browser workers per batch, an option to measure: one worker stays the default, and a two-worker run plans from one-worker durations and uploads none of its own. .github/workflows/nightly.yml runs from main every night and by hand: season timing for every start on 476. The full suite on 476 and dev, in the same rolling-all mode, runs only by hand with suite=true. .github/workflows/e2e.yml and season-timing.yml are the reusable jobs behind them. docs/TESTS.md, Continuous integration, describes the jobs and artifacts.

Trigger and read runs with the GitHub CLI, for example: gh workflow run tests.yml --ref 476 -f mode=all; gh workflow run tests.yml --ref 476 -f mode=rolling-all -f request_id=full-476 for the complete suite (add -f workers=2 for two browser workers per batch); gh workflow run tests.yml --ref main -f target=476 -f mode=specs -f specs="specs/boot.spec.js"; gh workflow run nightly.yml -f timing_ref=476; gh run list --workflow tests.yml --branch 476 --limit 5; gh run view <run-id> for job results and the summary; gh run view <run-id> --log-failed for failing step logs; gh run download <run-id> -n report-tests -D ci-report for the merged HTML/JSON report.

The complete suite (mode=rolling-all) takes about two and a half hours. Run it only on an assembled integration candidate, never on a feature branch. A feature branch is tested with mode=specs for the specs it adds or changes and mode=changed with base set to the branch's fork point, which also selects the fixture guards whose inputs the branch changed.

Fixture guards are the specs listed in tests/e2e/support/fixture-guards.json: they compare shipped sources or content with a committed reference fixture (a hash, a reconstructed source file or a pinned snapshot), so a legitimate change to one of their inputs fails them until the fixture is updated in the same change. Each guard declares its inputs with dependsOnFixtureGuard(__filename), and the changed selection keeps them even though it bounds other runtime dependencies. When a change moves a guarded fixture, update the fixture on the same branch. Prefer focused assertions on the fields a test needs over new whole-file or whole-snapshot hashes; when a hash is the contract, add the spec and its focused inputs to the list. docs/TESTS.md describes the selection.

Only pushed branches can be tested. To test work, create a new branch and push that; agents push main or dev only when the owner asks. A passing run is evidence, not owner acceptance; visual, device, and play acceptance remain the owner's.

For manual CI, keep the branch name, published commit and run links together. The publisher retires the remote branch after its runs and reviews finish and the work is integrated or the probe is superseded. Use git push --force-with-lease=refs/heads/BRANCH:SHA origin --delete BRANCH with the recorded branch and commit. Verify deletion with git ls-remote --heads origin refs/heads/BRANCH. If the tip moved or another check still needs it, record who will finish cleanup and when.

Local load measurements

For owner-controlled startup diagnostics, append ?loadTiming=1 to the local game URL and reload. This records the main menu, bookmark selection and game loading, including Quick Start, Observe and saved games. Each load prints a console report; JSON.stringify(FB.game.loadTiming.reports(), null, 2) returns the latest twenty reports for copying. FB.game.loadTiming.enable(true) enables subsequent loads in the current page, and enable(false) disables them when no load is active. This is local-only, opt-in and transient. Interpret operation selfMs without double counting totalMs, and keep unattributed time distinct from measured synchronous work. The measurement contract is in docs/designs/ui.md. Agents may author coverage in tests/e2e/specs/load-timing.spec.js and inspect owner-provided reports, but must not run measurements or the harness on the local machine.

Map performance baseline

tests/e2e/specs/map-performance.spec.js is a diagnostic spec that records map pan and zoom frame times, buildBase time after an ownership change, time to first map, long tasks and retained map canvas bytes at far, middle and close zoom for a desktop and a phone size under Chromium CPU throttling. It attaches every sample with medians, 95th percentiles and spread as JSON, and asserts only that each figure was recorded, never a speed. Run it in GitHub Actions only; details are in docs/TESTS.md.

Local fast-forward profiler

The built-in profiler in js/main.js is disabled by default and available only from file:// or HTTP(S) on localhost, 127.0.0.1, or IPv6 loopback. It is session-only: nothing is stored in saves, preferences, or telemetry.

For an owner-controlled measurement, pause the game and use the browser console:

FB.game.fastForwardTiming.enable(true);

Fast-forward a season using the normal game control, then inspect or copy:

FB.game.fastForwardTiming.last JSON.stringify(FB.game.fastForwardTiming.last, null, 2)

Disable with FB.game.fastForwardTiming.enable(false). Changing the setting during an active fast-forward returns false; enable it before starting the burst. Each completed burst replaces last and prints its report and tables to the console.

Reports include elapsed time, simulated days, batch count, simulation time, time between batches, operation rows, and work counters. Row totalMs includes timed children; selfMs excludes them. Do not add parent and child totals together. maxMs is the slowest individual call, not the whole season. Between-batch time includes browser work; deferred paint and IndexedDB completion are not measured. Save serialization, autosave scheduling, and the final UI refresh have separate rows. Instrumentation itself has overhead.

Army phases and operations cover muster/disband, orders, movement, reinforcement, supply, battles, and sieges/rebellions. Counters expose repeated projections, failed musters, cache hits, source scans, and invalidations. Annual worldTick rows break down population, rulers, succession, religion, diplomacy, and building work. Population rows include capacity/attraction, enterprise upgrade snapshots, migration, settlement changes, and community projects. Annual rows appear only when the burst crosses the year boundary; confirm worldTick.calls is present before comparing annual work with an ordinary season.

Compare the same starting save and season with comparable browser conditions; changing war counts, annual work, or a warmed cache can change the workload. Use counters and self time to identify repeated work before optimizing. Preserve simulation ordering, seeded RNG, and cache invalidation behavior. New timers must remain opt-in and transient, balance enter/leave in finally, and restore wrapped functions after the burst, including errors. Relevant coverage lives in tests/e2e/specs/time-controls.spec.js, annual-world-profiling.spec.js, and army-daily-performance.spec.js. Agents may inspect owner-provided reports and saved traces, and may trigger and read the CI season timing, but must not run profiling or the harness on the local machine.

Season timing

tests/e2e/measure/season-timing.js is a measurement tool, not a regression spec. It enumerates every start the catalogue offers, starts each through the ordinary seed input with automation resolving events, enables this profiler, and fast-forwards season by season. It records wall and simulation time, the slowest rows and counters, and workload (player settlements against their limit, held counties, armies, characters) per season. Its report flags a season far slower than the start's typical season, a season 1.5 times slower than the same season a year earlier, a season 1.5 times slower than the previous nightly measurement, starts that fail or stall, per-day cost that more than doubles, and player deaths, naming the state parts that grew. The nightly profile input (with only) adds a V8 CPU profile per season and lists the top functions by self time with their callers. It runs nightly in CI; the 90-day spec bound does not apply to it.


Controlled CI comparisons

The public paired measurement drivers and Nightly dispatch recipe are documented
in docs/TESTS.md#controlled-paired-speed-comparisons. Keep game revisions separate
from the exact tooling revision. The focused speed-comparison.spec.js uses
synthetic measurements and child-process responses only; it must not run long
campaigns or invoke measurement drivers. Preserve every sample, fail incomplete
pairs and workload/browser mismatches, and publish available raw data and error
reports even when comparison fails. Numeric workflow-call inputs from dispatch
must be explicitly converted at the reusable call boundary. Tooling checks do
not satisfy performance targets; actual matched CI comparisons and separate
profile evidence remain owner-controlled acceptance.

A season subject is BOOKMARK:SCENARIO, optionally followed by a form,
BOOKMARK:SCENARIO@weather-neutral. The form loads the JSON mod in
tests/e2e/fixtures/weather-neutral/ in the candidate only (season-timing.js
--mod, through the ordinary stored-mod import; the run fails when the mod is
not applied, and the baseline must report no mod) and runs the season workload
as for the plain subject. The mod gives every shipped climate zone no weather
and sets balance.countyResourceEffectMult to 0, supplyWinterDrainMult back to 1.5 and the two AI weather balance keys to 0, so a batch that adds weather
and county resources replays the old game and its seasons pair again. A mod
cannot remove weather kinds, so neutral data means zones without weather
(docs/MODDING.md, Climate zones and season kinds and County resources).
weather-neutral.spec.js proves that with the mod the seeded 867 and 1066 ruler
seasons reproduce the fingerprints recorded before weather. The matching rule
is unchanged. For every season sample the tool rejects for a mismatched
workload it also writes an UNMATCHED line to summary.txt (and unmatched rows to
comparison.json): each side's median cost per simulated day with its range, and
its workload (days, armies, active wars, characters, held counties). An
unmatched line is not a paired result and claims no gain.
