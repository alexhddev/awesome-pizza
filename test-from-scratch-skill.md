# The `/test-from-scratch` skill

A Claude Code skill that builds a complete, plan-driven test automation project for a web app, from an empty folder to a tested, documented project with CI. It reproduces the process in [create-from-scratch.md](create-from-scratch.md), so you don't have to repeat it by hand, and it works in five stacks, not just the one this repo uses.

## Contents

1. [The story](#1-the-story)
2. [What it does](#2-what-it-does)
3. [Supported stacks](#3-supported-stacks)
4. [Install](#4-install)
5. [Use it](#5-use-it)
6. [The setup questions](#6-the-setup-questions)
7. [The phases](#7-the-phases)
8. [What you get at the end](#8-what-you-get-at-the-end)
9. [Ground rules the agent follows](#9-ground-rules-the-agent-follows)
10. [How each stack maps the ideas](#10-how-each-stack-maps-the-ideas)
11. [Inside the skill](#11-inside-the-skill)
12. [How it was built and verified](#12-how-it-was-built-and-verified)
13. [Limitations](#13-limitations)
14. [Maintaining it](#14-maintaining-it)

---

## 1. The story

This repository started as a small pizza-ordering app (an Express API with a vanilla JS UI) and grew, one step at a time and with Claude Code, into a full test project:

- Playwright UI, API, end-to-end, accessibility, mobile and security tests, built from a written test plan
- known app defects recorded as expected-failure tests
- Vitest unit tests, a Bruno API collection, Swagger docs and Gherkin scenarios
- a GitHub Actions pipeline

Every step was written down in `create-from-scratch.md`, together with the problems hit and how they were fixed.

That guide answers "how was this built?". The skill answers the next question: **"can an agent build the same thing for any app, in one go?"** It turns the guide into a repeatable workflow. The agent asks which app and which stack, then walks through the same phases, stopping after each one for your review.

## 2. What it does

From a single prompt, `/test-from-scratch`:

1. **Asks the important questions first:** which app to test, and which language, tool, test framework, test layers and extras to use.
2. **Shows a summary** and waits for your go-ahead. Nothing is created before that.
3. **Works through up to 18 phases:** explore the app, write a test plan, build page objects and an API client, write and stabilise the tests, add optional layers (OpenAPI docs, Bruno, unit tests, Gherkin, CI), and write the docs.
4. **Stops after every phase** with a short report and lets you continue, change something, or stop.
5. **Commits locally** after every phase, and **asks before pushing** at the end.

It handles three kinds of app (system under test):

| You give | It can | It can't |
|---|---|---|
| A **URL** (running app) | explore, plan, write UI and API tests, Bruno, Gherkin, CI | unit-test the app's code or add docs to it (no source access) |
| A **local folder** | everything, including unit tests and OpenAPI docs; it starts the app itself | — |
| A **Git repo** | same as a folder, after cloning it | — |
| The **Awesome Pizza demo** | reproduce this repo's project | — |

## 3. Supported stacks

| Language | Tool | Test framework | API tests | Accessibility |
|---|---|---|---|---|
| TypeScript | Playwright | Playwright Test | `request` fixture | `@axe-core/playwright` |
| C# | Playwright | NUnit, MSTest or xUnit v3 | `APIRequestContext` | `Deque.AxeCore.Playwright` |
| C# | Selenium | NUnit, MSTest or xUnit v3 | `HttpClient` | `Deque.AxeCore.Selenium` |
| Java | Playwright | JUnit (6) or TestNG, Maven or Gradle | `APIRequestContext` | `com.deque.html.axe-core:playwright` |
| Java | Selenium | JUnit (6) or TestNG, Maven or Gradle | REST Assured | `com.deque.html.axe-core:selenium` |

TypeScript + Playwright reproduces this repo's project exactly. TypeScript + Selenium is not supported; the skill says so and asks you to choose again.

## 4. Install

The skill is installed **user-level**, so it's available in every folder:

```
C:\Users\<you>\.claude\skills\test-from-scratch\     (Windows)
~/.claude/skills/test-from-scratch/                  (macOS / Linux)
```

A versioned copy is committed in this repository at [.claude/skills/test-from-scratch/](.claude/skills/test-from-scratch/), so it's also available as a project skill whenever Claude Code runs inside this repo.

- **Use it in any folder:** copy the folder from this repo into your user skills folder:
  ```bash
  cp -r .claude/skills/test-from-scratch ~/.claude/skills/
  ```
- **Share it:** clone this repo and run the command above, or copy the folder into another repo's `.claude/skills/` and commit it.

After installing or changing it, **restart Claude Code** (or reload the VS Code window) so it's picked up.

**Prerequisites on the machine** (the agent checks them in Phase 1 and stops with install instructions if one is missing; it never installs SDKs itself):
- Git
- TypeScript stack: Node.js 20+
- C# stacks: the newest LTS .NET SDK (.NET 10 as of late 2026) and PowerShell 7 for Playwright's browser installer
- Java stacks: JDK 17+ (newest LTS preferred) and Maven 3.9+ or Gradle
- Selenium stacks: Google Chrome
- Node.js too if the app under test is a Node app you want started for you

## 5. Use it

1. Open Claude Code in an **empty folder** for a new project. If the tests should live inside the app's own repository, open that folder instead.
2. Start the skill, optionally passing the app:

   ```
   /test-from-scratch
   /test-from-scratch https://my-app.example.com
   /test-from-scratch C:\code\my-app
   /test-from-scratch https://github.com/someone/some-app.git
   ```

3. Answer the setup questions (section 6) and confirm the summary.
4. After each phase, read the report and choose:
   - **Continue to Phase N+1**
   - **Change something first**: say what to adjust; the agent redoes it and re-runs that phase's checks
   - **Stop here**: everything is committed and you get a progress summary
5. **To resume later,** run `/test-from-scratch` again in the same folder. The agent reads the "Setup choices" table in the project's `create-from-scratch.md`, tells you which phase was finished last, and offers to continue from the next one.
6. At the end, decide whether to push and to which remote.

**Tip for a first try:** use the Awesome Pizza demo with TypeScript + Playwright and compare the result with this repository. Then try a C# or Java stack on the same app.

## 6. The setup questions

The agent asks in up to four short rounds, plus a confirmation. It detects what it can (installed SDKs, the app's language, start command and port) and only asks about the rest.

| Round | Asks | Notes |
|---|---|---|
| 1. App | URL, local folder, Git repo, or the Awesome Pizza demo; then the address or path | Skipped if you passed it with the command. For source code it detects the language, start command, port, API and existing docs or tests |
| 2. Stack | Language (TypeScript, C#, Java); tool (Playwright, Selenium); where the tests live | "Inside the app repo" or "separate folder" is only asked when there's source code |
| 3. Details | C#: NUnit, MSTest or xUnit v3. Java: JUnit or TestNG, Maven or Gradle. **Test layers:** API, accessibility, mobile, security and defects. **Extras:** Bruno, Gherkin, CI, OpenAPI docs, unit tests, Playwright agents, Playwright CLI | Only options that make sense are shown: no API tests for an app without an API, no unit tests or docs without source, no Playwright tools for Selenium |
| 4. Extras | CI provider (GitHub Actions, Azure DevOps, GitLab CI); Gherkin as documentation or runnable | Only for the extras you picked |
| Confirm | A summary table of every choice and the phases that will run | Choose "Start" or "Change answers" |

UI tests, a smoke tag and end-to-end journeys are always included.

## 7. The phases

Phases for layers you didn't choose are skipped, and the report says so.

| # | Phase | What happens | Done when |
|---|---|---|---|
| 1 | Prerequisites and the app | Checks tool versions; gets the app (clone, install, start) or confirms the URL answers | Versions printed, app responds |
| 2 | Test project and smoke test | Creates the project, points it at the app (and starts the app for test runs when it has the source), adds 2 smoke tests, `git init`, starts the build log | Smoke tests pass, first commit |
| 3 | AI tooling (optional) | Playwright Test Agents and/or the Playwright CLI skill | Files created |
| 4 | Explore the app | Reads the code, uses the app in a real browser, probes the API, lists suspected defects | Findings recorded, no tests yet |
| 5 | Test plan | `TEST_PLAN.md`: features, scope, approach, test cases with IDs and priorities, suspected defects, environment, criteria, order | Plan written; tests only proposed |
| 6 | File plan | Folder layout, spec file → test IDs → tags table, support responsibilities, where the tests live and why | Every case ID has a home |
| 7 | Project guidance | `CLAUDE.md`: commands, architecture, conventions, coding standards for the stack | Written, nothing invented |
| 8 | First spec | Minimal support code (page objects, fixtures or base class) and the first area's tests | Passes 3 runs in a row |
| 9 | Review and refine | A critical self-review of the first spec, using the checklist from this project | Fixes applied, 3 runs green |
| 10 | Rest of the plan | API probes, full support layer, all remaining specs; defects as expected failures | Every case implemented or deferred with a reason |
| 11 | Stabilise and verify | Whole suite 3 times, static check, each expected failure confirmed to fail for the right reason | 3 clean runs |
| 12 | Update docs | Test plan status and defects, CLAUDE.md | Docs match the code |
| 13 | OpenAPI docs (source, optional) | Spec + Swagger UI + a test that the spec matches the routes | Docs served and tested |
| 14 | Bruno (optional) | Collection with tests, run script and reports | Full run green |
| 15 | Unit tests (source, optional) | Unit tests of app code in the app's own language; extracts logic without changing behaviour | Unit tests green, other suites still green |
| 16 | Gherkin (optional) | `.feature` files tagged with test-plan IDs, documentation-only or runnable | Syntax checked with the official parser |
| 17 | CI (optional) | Pipeline for the chosen provider, rehearsed locally with CI settings | Rehearsal green |
| 18 | README, final report, push | README, completed build log, final run, summary; asks whether to push | Push decision made |

**The report after each phase:**

```
## Phase 10 done: Rest of the plan
**Did:** probed 9 API edge cases; finished the support layer; wrote 14 spec files.
**Files:** tests/api/*.api.spec.ts, tests/ui/*.spec.ts, tests/support/...
**Checks:** full suite 118 passed (15 expected failures).
**Decisions / findings:** new defect §5.12: POST without a JSON body returns 500.
**Next:** Phase 11 - repeat runs, type-check, verify expected failures.
```

## 8. What you get at the end

The exact files depend on the stack and your choices. For TypeScript + Playwright with every layer:

```
<project>/
├── TEST_PLAN.md              # cases with IDs, defects (§5), file plan (§9)
├── CLAUDE.md                 # commands, architecture, conventions, coding standards
├── README.md                 # test layers, setup, commands, CI, defects
├── create-from-scratch.md    # the build log: every phase as a step someone could repeat
├── playwright.config.ts      # projects: api, chromium, mobile
├── tests/
│   ├── api/  ui/  e2e/  security/  unit/  smoke.spec.ts
│   └── support/              # fixtures, page objects, API client, test data
├── bruno/                    # API collection
├── features/                 # Gherkin
└── .github/workflows/ci.yml  # or azure-pipelines.yml / .gitlab-ci.yml
```

C# projects get a `tests/<App>.Tests/` .NET project with `Api/`, `Ui/`, `E2e/`, `Security/` and `Support/` folders. Java projects get `src/test/java/...` with the same structure.

## 9. Ground rules the agent follows

- **Nothing before confirmation:** no files, installs or clones until you approve the setup summary.
- **A stop after every phase:** never two phases in a row without asking.
- **Verify, don't assume:** it runs the tests at the end of each phase, probes the real behaviour before claiming a defect, and reports failures honestly.
- **Known defects** are tests of the correct behaviour marked as expected failures (`test.fail()`, `it.fails()`, or a `KnownDefect` helper in C# and Java). Each one is checked once to fail for the right reason and recorded in `TEST_PLAN.md` §5.
- **The app is left alone** unless you chose a layer that needs source changes. Even then, behaviour (bugs included) must stay the same, and the existing suites are re-run to prove it.
- **Git:** one local commit per phase; **never pushes** without your explicit yes and a remote you name; never pushes to the app's original repository (`upstream`).
- **Current versions:** packages are installed at their latest versions when it runs, not versions remembered from training.
- **Isolation:** tests create their own data and never change shared seed data.
- **A build log:** `create-from-scratch.md` grows with every phase. It's both a deliverable and how the agent resumes.
- **No secrets** in code or commits; tool output folders that may hold credentials are ignored.

## 10. How each stack maps the ideas

| Idea | TS + Playwright | C# + Playwright | C# + Selenium | Java + Playwright | Java + Selenium |
|---|---|---|---|---|---|
| Shared setup | `test.extend` fixtures | `PageTest` base class | Base class with a `WebDriver` | `@UsePlaywright` options | Base class with a `WebDriver` |
| Start the app for tests | `webServer` | `AppServer` helper in an assembly-level setup | same | `AppServer` in a launcher listener / extension | same |
| Waiting | Auto-waiting, web-first assertions | same | Explicit `WebDriverWait` helpers | same as Playwright | Explicit `WebDriverWait` helpers |
| Case tables | `for` loop over typed cases | `[TestCase]` / `[DataRow]` / `[Theory]` | same | `@ParameterizedTest` | same |
| Expected failure | `test.fail()` | `KnownDefect` helper | same | `KnownDefect` helper (TestNG: `expectedExceptions`) | same |
| Mock failures | `page.route` | `Page.RouteAsync` | CDP network handler (Chrome only) | `page.route` | `NetworkInterceptor` (Chrome only) |
| Timers | `page.clock` | `Page.Clock` | Injected fake timers or a bounded wait | `page.clock()` | same as C# Selenium |
| Mobile | `devices['Pixel 5']` | `Playwright.Devices["Pixel 5"]` | Chrome mobile emulation with explicit size | `setDeviceName("Pixel 5")` | Chrome mobile emulation with explicit size |
| Tags | `{ tag: '@smoke' }`, `--grep` | `[Category]`, `--filter` | same | `@Tag`, `-Dgroups` | same |
| Runnable Gherkin | playwright-bdd | Reqnroll | Reqnroll | Cucumber-JVM | Cucumber-JVM |

Where Selenium can't do something cleanly (network mocking, fake timers), the agent uses the closest workaround. If that isn't reliable, it keeps the case in the test plan as "manual / deferred" with the reason, and never drops it silently.

## 11. Inside the skill

```
test-from-scratch/
├── SKILL.md                              # entry point: rules, resume check, phase list, report format
└── references/                           # read only when needed, to keep the context small
    ├── questions.md                      # the setup rounds, options and the summary table
    ├── phases.md                         # all 18 phases: goal, steps, "done when"
    ├── layers.md                         # optional layers: agents/CLI, OpenAPI, Bruno, unit tests, Gherkin, CI
    ├── pitfalls.md                       # problems already hit in this project, with fixes
    ├── stack-typescript-playwright.md
    ├── stack-csharp-playwright.md
    ├── stack-csharp-selenium.md
    ├── stack-java-playwright.md
    └── stack-java-selenium.md
```

- `SKILL.md` sets `disable-model-invocation: true`, so the skill only runs when you type `/test-from-scratch`. Claude never starts it by itself.
- Every stack file has the same 14 numbered sections, so a phase can say "stack §6" and mean the right thing in any stack:

  §1 prerequisites · §2 create the project · §3 point at the app · §4 smoke test · §5 layout and naming · §6 support layer · §7 techniques · §8 running tests · §9 static check · §10 verify expected failures · §11 coding standards · §12 CI specifics · §13 runnable Gherkin · §14 pitfalls

- `pitfalls.md` turns this project's debugging history into rules applied up front. Examples: pause the fake clock before testing toasts, wait for CSS transitions before axe scans, never reuse a stale server after changing the app, and always send an explicit JSON content type.

## 12. How it was built and verified

1. **Design questions first.** Before writing anything, the decisions were asked and answered:
   - **Format:** a skill rather than a background subagent, because only a skill can ask questions as it starts.
   - **Location:** user-level.
   - **Stacks:** the five above.
   - **System under test:** chosen at the start of each run.
   - **Source-dependent layers:** only when source code is given.
   - **Checkpoints:** a stop after every phase.
   - **Git:** local commits, push only on request.
   - **Name:** `/test-from-scratch`.
2. **Plan reviewed** before building.
3. **Source material:** the whole `create-from-scratch.md` was re-read so the TypeScript reference matches it step by step. The phases, layers and pitfalls were taken from it.
4. **C# and Java details checked against current official sources** (docs sites, NuGet, Maven Central, GitHub READMEs) by a separate research agent. The corrections it led to:
   - .NET 8/9 are out of support, so the skill uses the newest LTS (.NET 10); JUnit's current major is 6; the Java LTS is 25.
   - Chrome's device list no longer has "Pixel 5", so Selenium uses explicit screen metrics (393×727, scale 2.75).
   - REST Assured 7 needs an extra JSON-path module.
   - `WebDriverWait` now ships in `Selenium.WebDriver`.
   - The C# Playwright axe API is `Page.RunAxe(...)`.
   - The Reqnroll, Cucumber and JUnit version-alignment files (BOMs) are named in the references.
5. **Structural checks:** valid frontmatter, every link resolves, and every stack file has §1–§14.

**Not yet done:** a full run end to end. The first real runs, especially in C# and Java, will show what to refine.

## 13. Limitations

- **Long and costly:** a full run is a big job, with many tool calls and up to 18 stops. You can stop at any phase and resume later.
- **C# and Java references are untested in practice:** they're based on verified documentation but haven't built a project yet. Expect small fixes after the first runs.
- **Selenium gaps:** network mocking and timer control are Chrome-only or need workarounds; some cases may end up deferred.
- **Playwright Test Agents** generate TypeScript tests. In C# or Java projects they're only useful for exploring and planning, and the agent asks before installing them.
- **No SDK installs:** it tells you what's missing instead.
- **Apps that need login or special data** need test credentials from you in Phase 1. They're kept in an ignored file.
- **Dated facts:** version notes ("as of late 2026") will go out of date. The agent detects installed SDKs and looks up the latest packages at run time, so those notes are only fallbacks.

## 14. Maintaining it

- **When the process changes in this repo**, update `create-from-scratch.md` first, then mirror the change in `phases.md`, `layers.md` or `pitfalls.md`, and in the TypeScript stack file if it's stack-specific.
- **After a run in a new stack**, add whatever went wrong to that stack's §14 and to `pitfalls.md` if it's general.
- **Keep the numbered sections in step:** if you add a section to one stack file, add it to all five, or the phases' "stack §N" references stop lining up.
- **Re-check versions** about twice a year, or when a new .NET/Java LTS, JUnit major, or Playwright/Selenium major ships.
- **The repo copy is the source of truth.** Edit `.claude/skills/test-from-scratch/` here, commit, then refresh your user-level copy with `cp -r .claude/skills/test-from-scratch ~/.claude/skills/`. Check the two match with `diff -r .claude/skills/test-from-scratch ~/.claude/skills/test-from-scratch`.
