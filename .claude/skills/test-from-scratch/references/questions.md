# Phase 0: setup questions

Use AskUserQuestion. Limits: at most 4 questions per call and 2-4 options per question (the user can always type "Other"). Build options dynamically from earlier answers, but keep within those limits. Put the recommended option first with "(Recommended)" in its label. Make each question self-contained: the user may only see the dialog.

Detect before asking where you can (don't ask what you can find out), but always confirm detected values in the summary.

## Round 1: system under test

Skip Q1 if the user passed an argument; infer the type from it (`http(s)://...` app URL, a path that exists locally, or a Git URL ending in `.git` / a GitHub/GitLab repo URL).

**Q1 "What is the system under test (the app to test)?"** (header "App")
- "A running URL" - a deployed or local web app I give the address of; no source access
- "A local folder" - the app's source is on this machine
- "A Git repo" - clone the app's source from a repository URL
- "Awesome Pizza demo" - clone github.com/alexhddev/awesome-pizza, the app the original project tested

Then ask in plain text for the value (URL, folder path or repo URL) unless it was typed under "Other" or passed as an argument. For a folder or repo, look at the source (README, package.json / *.csproj / pom.xml, Dockerfile) to detect: language and framework, how to start it, the port, whether it has an HTTP API, and whether it already has OpenAPI docs or tests. For a URL, fetch it once to confirm it answers, and note whether `/api`-style endpoints or an OpenAPI document are visible.

Record `source_access = yes` for folder/repo/demo, `no` for a URL.

## Round 2: stack and location

**Q1 "Which language should the test project use?"** (header "Language")
- "TypeScript" - Node.js; with Playwright this is the original project's stack, reproduced exactly
- "C#" - .NET test project (NUnit, MSTest or xUnit)
- "Java" - Maven/Gradle project with JUnit or TestNG

**Q2 "Which browser automation tool?"** (header "Tool")
- "Playwright (Recommended)" - auto-waiting, network mocking, clock control, API testing built in
- "Selenium" - WebDriver standard; some techniques (network mocking, fake timers) need workarounds

If the user picks TypeScript + Selenium, explain it is not supported by this skill (no reference) and ask again: Playwright with TypeScript, or Selenium with C# or Java.

**Q3 "Where should the test project live?"** (header "Location") - only when source_access = yes:
- "Inside the app repo (Recommended)" - tests match the code at every commit; one command and one CI job run everything
- "Separate folder/repo" - better for testing deployed environments or several apps; can't reuse the app's types

When source_access = no, the location is a new folder; ask only for its name (Round 3 or plain text). Suggest `<app-name>-<tool>-tests` (e.g. `shop-playwright-tests`).

## Round 3: framework details and test layers

Ask only the questions that apply (max 4 per call):

**C#: "Which .NET test framework?"** (header "Framework") - "NUnit (Recommended)" (richest Playwright support, `[Category]`, parallel by fixture) / "MSTest" / "xUnit v3" (xUnit v2 if the user types it). Detect installed SDKs with `dotnet --list-sdks` and use the newest LTS installed (.NET 10 as of late 2026; never the out-of-support 8/9); mention it in the summary instead of asking. If no LTS SDK is installed, stop and say which to install.

**Java: "Which Java test framework and build tool?"** (header "Framework") - "JUnit + Maven (Recommended)" (JUnit 6, the current major) / "TestNG + Maven" / "JUnit + Gradle". Detect `java -version` (need 17+; prefer the newest LTS installed) and `mvn -v` / `gradle -v`.

**"Which test layers should the suite include?"** (header "Layers", multiSelect) - UI tests, a smoke tag and E2E journeys are always included; offer:
- "API tests" - only if the app has an HTTP API (otherwise omit); status codes, validation, auth
- "Accessibility (axe)" - automated WCAG scans of key pages
- "Mobile viewport" - layout and main flow on a phone-sized emulated device
- "Security & defect checks" - XSS, auth bypass, business-rule probes; confirmed bugs become expected-failure tests

**"Which extra deliverables?"** (header "Extras", multiSelect) - build from this list, max 4 options; if more apply, ask a second question in the next round:
- "Bruno API collection" - plain-text API requests + tests, runnable from CLI (only if the app has an API)
- "Gherkin scenarios" - business-readable .feature files tagged with test-plan IDs
- "CI pipeline" - runs every layer on pull requests and pushes to main
- "OpenAPI / Swagger docs" - only if source_access = yes, the app has an API and has no OpenAPI docs yet
- "Unit tests of app code" - only if source_access = yes; written in the app's language
- "Playwright Test Agents" - Playwright stacks only; planner/generator/healer subagents (best with TypeScript)
- "Playwright CLI skill" - Playwright stacks only; lets Claude drive a browser from the shell

## Round 4: details for chosen extras (skip if none apply)

- If CI: **"Which CI provider?"** (header "CI") - "GitHub Actions (Recommended)" / "Azure DevOps Pipelines" / "GitLab CI".
- If Gherkin: **"How should Gherkin scenarios be used?"** (header "Gherkin") - "Documentation only (Recommended)" (traceable to automated tests by ID, nothing extra to maintain) / "Runnable" (playwright-bdd for TypeScript, Reqnroll for C#, Cucumber-JVM for Java; step definitions reuse the page objects).
- If unit tests: state the framework you'll use for the app's language (Vitest for TypeScript/JavaScript, xUnit or NUnit for .NET, JUnit for Java, pytest for Python) in the summary rather than asking, unless the app already uses another one (then use that).

## Summary and confirmation

Show a table:

| Setting | Value |
|---|---|
| System under test | ... (type, value, start command, port, API yes/no, source access) |
| Stack | language + tool + framework + build tool/runtime version |
| Project location | ... |
| Test layers | ... |
| Extras | ... (with CI provider / Gherkin mode / unit framework) |
| Checkpoints | Stop after every phase |
| Git | Local commits per phase; push only if you approve at the end |
| Phases to run | list the phase numbers and names that apply |

Then AskUserQuestion: **"Start building with these settings?"** (header "Confirm") - "Start (Recommended)" - begins Phase 1 / "Change answers" - tell me what to change.

Do not start Phase 1 until the user chooses "Start".
