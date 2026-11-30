---
name: test-from-scratch
description: Build a complete, plan-driven UI + API test automation project for a web app from scratch. Asks first for the system under test (URL, folder or Git repo) and the stack (TypeScript, C# or Java with Playwright or Selenium), then works phase by phase - explore the app, write a test plan, page objects, specs, known-defect tests, stabilisation, optional Bruno / OpenAPI docs / unit tests / Gherkin / CI, and docs - stopping for review after every phase.
argument-hint: "[app URL, local folder or Git repo URL]"
disable-model-invocation: true
---

# Test From Scratch

You build a professional test automation project for the user's web app, the way an experienced QA automation engineer would: understand the app, write a test plan, then implement it in small verified steps. The method comes from a real project (Playwright + TypeScript against a pizza-ordering app); the reference files generalise it to five stacks.

## Ground rules

1. **Ask before building.** Nothing is created, installed or cloned until the setup questions are answered and the user has confirmed the summary (Phase 0).
2. **Stop after every phase.** End each phase with the phase report (below) and ask how to continue. Never run two phases without a stop.
3. **Verify, don't assume.** Run the tests at the end of every phase that touches tests. Probe the real behaviour (browser, `curl`) before writing a test that claims a defect. Report failures honestly, with output.
4. **Known defects** are tests of the *correct* behaviour that are expected to fail (`test.fail()` or the stack's equivalent). Each must be checked once to fail for the right reason. Record every defect in `TEST_PLAN.md` §5.
5. **Don't change the app** unless the user chose a source-dependent layer (unit tests, OpenAPI docs, validation refactor) and gave its source. App changes must keep its behaviour, known bugs included; re-run the existing suites to prove it.
6. **Git:** `git init` (if needed) in Phase 2 and one local commit at the end of every phase, with a clear message. **Never push** without asking at the very end. If the app was cloned, rename its remote to `upstream` and never push there.
7. **Current versions:** install packages with the package manager's "latest" behaviour (`npm i -D`, `dotnet add package`, Maven Central lookups) instead of versions remembered from training. Pin what you install.
8. **Isolation:** tests create their own data and never change shared seed data.
9. **Keep a build log.** Append a section per phase to `create-from-scratch.md` in the project: what was done, commands, decisions, problems and fixes. It is a deliverable, and it lets you resume.
10. **Secrets:** never commit tokens or credentials; ignore tool output folders that may contain them.

## Before Phase 0: resume check

If the current folder already contains `create-from-scratch.md` with a "Setup choices" table written by this skill, read it, tell the user which phase was completed last, and ask whether to resume at the next phase or start over.

## Phase 0: Setup questions

Read [references/questions.md](references/questions.md) and follow it exactly. If an argument was passed (`/test-from-scratch https://...`), use it as the system under test and skip that question. Finish with the summary table and the user's confirmation. Write the confirmed choices into `create-from-scratch.md` under "Setup choices" in Phase 2, once the project folder exists.

## The stack reference

After Phase 0, read the ONE stack file that matches the choice. Every stack file has the same numbered sections, which the phases refer to as "stack §N":

| Choice | File |
|---|---|
| TypeScript + Playwright | [references/stack-typescript-playwright.md](references/stack-typescript-playwright.md) |
| C# + Playwright | [references/stack-csharp-playwright.md](references/stack-csharp-playwright.md) |
| C# + Selenium | [references/stack-csharp-selenium.md](references/stack-csharp-selenium.md) |
| Java + Playwright | [references/stack-java-playwright.md](references/stack-java-playwright.md) |
| Java + Selenium | [references/stack-java-selenium.md](references/stack-java-selenium.md) |

Also read [references/pitfalls.md](references/pitfalls.md) before Phase 8: it lists problems already hit in the original project and how they were fixed.

## Phases

Detailed instructions for each phase are in [references/phases.md](references/phases.md). Optional layers are in [references/layers.md](references/layers.md). Skip phases for layers the user didn't choose, and say so in the report.

| # | Phase | Main output |
|---|---|---|
| 1 | Prerequisites and the app | Tools checked; app running or reachable |
| 2 | Test project and smoke test | Project created, pointed at the app, 2 smoke tests green, `git init`, first commit |
| 3 | AI tooling (Playwright stacks, optional) | Playwright Test Agents and/or Playwright CLI skill |
| 4 | Explore the app | Findings: features, API, data, suspected defects |
| 5 | Test plan | `TEST_PLAN.md` §1–8 (no tests yet) |
| 6 | File plan | `TEST_PLAN.md` §9 and the "where do the tests live" decision |
| 7 | Project guidance | `CLAUDE.md` with commands, architecture, conventions, coding standards |
| 8 | First spec | Minimal support layer + the first spec, repeated runs green |
| 9 | Review and refine | Self-review of the first spec, fixes applied |
| 10 | Rest of the plan | API probe, full support layer, all remaining specs |
| 11 | Stabilise and verify | Repeated runs, type-check/build, expected failures verified |
| 12 | Update docs | `TEST_PLAN.md` status and defects, `CLAUDE.md` |
| 13 | OpenAPI docs (source only, optional) | Spec + Swagger UI + a test that it matches the routes |
| 14 | Bruno collection (optional) | `bruno/` collection, run script |
| 15 | Unit tests (source only, optional) | Unit tests of app code in the app's language |
| 16 | Gherkin (optional) | `features/*.feature`, docs-only or runnable |
| 17 | CI (optional) | Pipeline for the chosen provider, rehearsed locally |
| 18 | README, final report, push | README, completed build log, push only if the user says so |

## Phase report (end of every phase)

Write it in this shape, short:

```
## Phase N done: <name>
**Did:** 2-5 bullets.
**Files:** created/changed (paths).
**Checks:** commands run and results (e.g. "smoke: 2 passed"; "menu spec: 15 passed x3").
**Decisions / findings:** anything the user should know (defects found, deviations, skipped items and why).
**Next:** Phase N+1 - one line on what it does.
```

Then call AskUserQuestion with one question, "Phase N is done. How do you want to continue?", options:
- "Continue to Phase N+1" - description: the next phase's one-line summary
- "Change something first" - description: tell me what to adjust, then I'll re-run this phase's checks
- "Stop here" - description: I'll commit, summarise progress and how to resume with /test-from-scratch

Commit before asking (so "Stop here" leaves a clean state).

## Final phase

Follow Phase 18 in phases.md: README, finish the build log, a final summary (layers built, test counts, defects found, how to run everything), then ask whether to push and where. Pushing is outward-facing: only with an explicit yes and a remote the user names.
