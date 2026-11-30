# Phases

Each phase lists its goal, the steps, and when it counts as done. "stack §N" means section N of the chosen stack file. Examples in brackets come from the original pizza-app project; adapt them to the user's app.

Every phase ends with: append to `create-from-scratch.md`, commit locally, phase report, ask how to continue (see SKILL.md).

---

## Phase 1: Prerequisites and the app

**Goal:** the tools work and the app answers.

1. Check the stack's tools (stack §1) and Git: print versions. If a tool is missing, stop and tell the user exactly what to install (with the official install command for their OS); don't try to install SDKs yourself.
2. Get the app:
   - **URL:** request it (`curl -sI`, or open it in a browser tool). Note redirects, auth walls, cookie banners.
   - **Local folder / Git repo / demo:** clone if needed (into the chosen location), install its dependencies with its own tooling, start it in the background on its port, and wait until it answers. Never kill processes you didn't start; if the port is busy, ask or use another port.
   - **Awesome Pizza demo:** `git clone https://github.com/alexhddev/awesome-pizza.git <project-name>`, `npm install`, `npm start` (port 3000). Then `git remote rename origin upstream`.
3. If the app needs login or seeded data, ask the user for test credentials or setup steps now; store them in an ignored `.env`-style file, never in code.

**Done when:** tool versions are printed and the app responds (status code and page title noted).

## Phase 2: Test project and smoke test

**Goal:** an empty but working test project pointed at the app.

1. Create the project (stack §2) in the chosen location. For a separate project, `git init`. For a cloned app, the repo already exists.
2. Point it at the app (stack §3): base URL from an environment variable with a sensible default; when the source is available, start the app automatically for test runs and reuse an already-running one locally.
3. Replace any generated example tests with a smoke test (stack §4): one UI check (page loads, title) and, if there's an API, one API check (a GET returns 2xx).
4. Ignore build/report folders in `.gitignore`.
5. Create `create-from-scratch.md` with a short intro and the **Setup choices** table from Phase 0, then a section for Phases 1-2.
6. Run the smoke tests.

**Done when:** smoke tests pass; first commit made ("Add <tool> test project with smoke tests").

## Phase 3: AI tooling (optional, Playwright stacks)

Follow [layers.md](layers.md) "Playwright Test Agents" and/or "Playwright CLI skill". Tell the user to restart Claude Code afterwards to load agents/MCP/skills (the current session continues without them).

**Done when:** files created and listed; nothing else changed.

## Phase 4: Explore the app

**Goal:** know what to test before planning.

1. **Read the code** (source access): routes and validation rules, data model and seed data, auth, how the UI renders data (look for `innerHTML`, string-built HTML, inline handlers), ID formats, error handling.
2. **Use the app** in a real browser (Playwright MCP tools, the Playwright CLI, or a scratch script): walk every main flow, note UI sections, messages/toasts, enabled/disabled rules, console errors, network calls. Take a snapshot of each main screen.
3. **Probe the API** if any: list endpoints (from code, OpenAPI, or observed network calls); try one happy call each.
4. Write the findings into the build log: features per UI section, endpoints, data behaviour (shared? resets when?), and **code smells to confirm later** (XSS sinks, unsigned tokens, missing validation, missing state rules, unencoded IDs, contrast/focus problems).

**Done when:** findings recorded. No tests written.

## Phase 5: Test plan

Create `TEST_PLAN.md` with:

1. **What the application does:** UI features and API endpoints.
2. **Scope:** in and out of scope (e.g. load testing, cross-browser beyond Chromium, visual baselines out).
3. **Approach & conventions:** test isolation (each test creates its own data; seed data is read-only), API-first for business rules, accessible locators first, tags (`smoke`, `security`, ...), the known-defect rule.
4. **Test cases:** tables per area with **ID | Case | Expected | Priority (P1-P3)**. IDs are prefixed by layer and area (`API-CRT-01`, `UI-CART-03`, `E2E-01`, `UI-A11Y-01`). Include negative and edge cases, mocked failures (API error, network failure, asset failure), and timer-based behaviour.
5. **Risks & suspected defects:** numbered list (§5.1, §5.2, ...), each with what was seen and why it matters.
6. **Environment & execution.** 7. **Entry / exit criteria.** 8. **Suggested implementation order.**

**Rule:** the plan only proposes tests. Don't write any yet.

**Done when:** `TEST_PLAN.md` §1-8 exist; the report lists the number of cases per area and the suspected defects.

## Phase 6: File plan

Add **§9 File plan** to `TEST_PLAN.md`:
- Folder tree for tests and support code (stack §5), with the naming convention per role.
- A **spec file -> test IDs -> tags** table, so every case has a home.
- Responsibilities of each support file (fixtures/base classes, API client, page objects, constants, builders, types).
- Planned config: projects/suites (API without browser, desktop browser, mobile), scripts or commands.
- **Where the tests live** and why (same repo: tests match the code at every commit, one run and one CI job, can reuse app types; separate: deployed environments, several apps, separate QA team).

**Done when:** §9 written and every case ID from §4 appears in the mapping table.

## Phase 7: Project guidance (CLAUDE.md)

Create `CLAUDE.md` (if the repo already has one, extend it), starting with `# CLAUDE.md` and a one-line purpose. Cover:
- **Commands:** start the app; run all tests, one file, one case by ID, by tag; reports; static check (stack §8, §9).
- **Gotchas:** server reuse, missing scripts the README claims, ports.
- **App architecture:** big picture only (what serves what, data storage, response shape).
- **Test conventions:** where fixtures/base classes live, constants, isolation, known-defect rule, test titles start with the plan ID.
- **Coding standards** for the stack (stack §11), matched to the existing code style.
- **Git:** which remote to push to.

**Done when:** CLAUDE.md written; nothing generic or invented.

## Phase 8: First spec

Pick the simplest UI area that still exercises the patterns (pizza app: the menu). Build **only** the support code it needs (stack §6): constants, one or two page objects, the fixture/base class. Then write its cases from the plan, including:
- content matches the API data, captured from the page's own response, not a second API call;
- images/assets load (poll a DOM property such as `naturalWidth`), and a placeholder or fallback appears when assets are blocked (route abort);
- an error message appears when the data API fails (mocked).

Run the file 3 times (stack §8) to catch flakiness. Read pitfalls.md first.

**Done when:** the spec passes on 3 repeated runs.

## Phase 9: Review and refine the first spec

Review it critically and fix. Checklist (all found in the original project):
- waiting for the right thing before asserting (e.g. all images loaded before checking console errors);
- retrying (web-first) assertions instead of one-off reads;
- assertions tied to implementation details (file paths) -> assert behaviour;
- state that lingers after an element hides (classes) -> also assert visibility/state class;
- missing failure types -> cover error response, non-JSON error page, network abort as a case table;
- one failing item hiding others -> soft assertions in loops.

**Done when:** fixes applied, 3 repeated runs green, the report lists each change.

## Phase 10: Rest of the plan

1. **Probe the API first** with `curl` (or the stack's HTTP client) for every suspected defect: malformed JSON, missing body, wrong types, forged or `null` tokens, IDs with `?`/`#`/`/`, CORS preflight. Write down the actual status and body. Tests must match what the app *really* does.
2. **Finish the support layer** (stack §6): types, constants (statuses, seed IDs, messages), builders (unique names, valid entities, tokens), API client returning raw responses plus `seed...()` helpers, remaining page objects, fixtures/base class.
3. **Write the remaining specs** per the file plan: API (CRUD, validation tables, auth), UI areas, E2E journeys (UI <-> API), accessibility (axe, serious/critical only), mobile, security, notifications/timers, theme or other UI state. Use the techniques in stack §7. Known defects: correct assertion + expected failure, message `Known defect TEST_PLAN §5.x: ...`.
4. Add run commands/scripts for each layer and tag (stack §8).

**Done when:** every case in the plan is implemented or explicitly deferred (with reason in TEST_PLAN), and the full suite passes.

## Phase 11: Stabilise and verify

1. Run the whole suite 3 times (stack §8). Fix every flaky test at its cause (pitfalls.md); never add fixed sleeps.
2. Static check (stack §9): type-check or build with warnings as errors where practical.
3. **Verify expected failures** (stack §10): temporarily disable the expected-failure marker in throwaway copies, run them, and read each real error. Each must fail on the intended assertion, not on a typo or setup error. Delete the copies.
4. Record the final numbers: tests, files, repeats passed, expected failures verified.

**Done when:** 3 consecutive full runs pass, static check clean, every expected failure confirmed.

## Phase 12: Update docs

- `TEST_PLAN.md`: status Implemented, confirmed defects with the test that proves each, new findings, §9 updated to match the real code.
- `CLAUDE.md`: final commands, projects/suites, helpers, gotchas found during stabilisation.

**Done when:** docs match the code.

## Phases 13-17: optional layers

Follow [layers.md](layers.md): 13 OpenAPI docs, 14 Bruno, 15 unit tests, 16 Gherkin, 17 CI. Each is its own phase with its own report and commit. After any change to app code, re-run all existing suites to prove behaviour is unchanged.

## Phase 18: README, final report, push

1. **README.md** (create or rewrite the testing part; keep the app's own docs if it's the app's repo):
   - title, one-paragraph description, CI badge if CI exists;
   - **test layers table:** layer | tool | location | test count | what it covers;
   - project structure tree; setup (prerequisites, install, browser install); a commands table;
   - CI jobs and artifacts and what changes on CI; conventions; known defects (link to TEST_PLAN §5); editor and AI tooling; further reading.
2. Finish `create-from-scratch.md`: contents list, every phase as a numbered step a person could follow, final result tree, everyday commands.
3. Run every suite one last time and report the totals.
4. Final summary to the user: what was built (layers and counts), defects found, how to run each layer, how to view reports, how to resume or extend.
5. Ask with AskUserQuestion: **"Push the project to a remote?"** - "Yes, to a remote I'll name" / "No, keep it local". On yes, ask for the remote URL (or offer `gh repo create` if the GitHub CLI is installed and logged in), add it as `origin` (the app's original remote stays `upstream`), push the branch, and show the URL. Never push to `upstream`.

**Done when:** README and build log complete, final run green, push decision made.
