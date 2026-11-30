# Optional layers

Each is its own phase with a report and a commit. "Source only" layers require source access; skip them for URL-only apps and say why.

---

## Playwright Test Agents (Phase 3; Playwright stacks)

Playwright 1.56+ ships planner, generator and healer agents. They work with the **Playwright Test runner (TypeScript/JavaScript)**. For C#/Java, explain that the agents generate TypeScript tests and are best used only for exploration and planning; ask before installing them in a non-TS project.

```bash
npx playwright init-agents --loop=claude     # run in the project root only
```

Creates `.claude/agents/playwright-test-{planner,generator,healer}.md`, `.mcp.json` (playwright-test MCP server), `specs/README.md`, `tests/seed.spec.ts`. Make the seed useful: it should `page.goto('/')` and later import from the shared fixtures. Tell the user to restart Claude Code and approve the MCP server. Run `git status` afterwards and confirm no files landed elsewhere.

## Playwright CLI skill (Phase 3; Playwright stacks)

```bash
npm install -g @playwright/cli@latest   # or: npx playwright cli (Playwright 1.59+ in a Node project)
playwright-cli install --skills          # adds .claude/skills/playwright-cli/
```

Add `.playwright-cli/` to `.gitignore` (snapshots/sessions may contain credentials). Restart Claude Code to load the skill. Commit the skill folder only if the whole team should get it (ask).

---

## Phase 13: OpenAPI / Swagger docs (source only, app with an HTTP API)

If the app already has OpenAPI docs, skip this and instead add a test that the published spec lists exactly the implemented operations.

Otherwise, prefer the framework's native generator when it exists (ASP.NET: `Microsoft.AspNetCore.OpenApi` / Swashbuckle; Spring: springdoc-openapi; FastAPI: built in). For a small Express/Node app without one, hand-write it (what the original project did):
1. `swagger.json` (OpenAPI 3.0.x) at the root: every operation, tags, security scheme, shared schemas, real examples and every error message. Document **actual** behaviour, including known defects. `"servers": [{ "url": "/" }]` so "Try it out" uses the serving host/port.
2. A page that loads Swagger UI from a **pinned** CDN version (e.g. `swagger-ui-dist@5.x.y` on unpkg) pointing at the spec.
3. Two routes: the page and the spec (e.g. `/api-docs`, `/api-docs/swagger.json`).
4. Validate every `$ref` resolves (small script; don't add a heavy validator dependency without asking). Open the page and run one "Try it out".
5. Test it: the page loads and the spec's operations equal the implemented routes.
6. Add to CLAUDE.md: update the spec whenever a route, rule or message changes.

Restart the app after changing it.

---

## Phase 14: Bruno collection (app with an HTTP API)

Plain-text `.bru` files versioned with the code. Layout:

```
bruno/
├── bruno.json               # { "version": "1", "name": "...", "type": "collection" }
├── collection.bru           # docs block
├── environments/local.bru   # baseUrl, seed ids, tokens
├── <Area>/folder.bru        # meta { name, seq } to fix the run order
└── <Area>/<Request>.bru
```

Folders: one per API area, plus "Validation" (4xx), "Auth", a lifecycle flow, "Known Defects", and "Docs" if OpenAPI exists.

Conventions:
- Every request has a `tests {}` block with chai: `expect(res.getStatus()).to.equal(201)`.
- JSON requests set `Content-Type: application/json` in `headers {}` explicitly.
- Requests that create data save ids in `script:post-response` only after checking success; otherwise log, don't throw:
  ```js
  const body = res.getBody();
  if (res.getStatus() === 201 && body && body.data) { bru.setVar("id", body.data.id); }
  else { console.error("Not created:", res.getStatus(), JSON.stringify(body)); }
  ```
- Each folder creates its own data so it can run alone; seed data is read-only.
- Bruno has no expected-failure mode: "Known Defects" asserts **today's** behaviour, named `DEFECT 5.x: ... (should be 400)`; update when fixed.
- Hard-to-type tokens stored precomputed in the environment.

Run: `npm i -D @usebruno/cli` (in a Node project; otherwise `npx @usebruno/cli` or a global install), script `cd bruno && bru run --env local`, override with `--env-var baseUrl=http://localhost:3456`, reports `--reporter-junit` / `--reporter-html` (paths relative to `bruno/`). In the Bruno app or VS Code extension: **Open Collection** and choose the folder (not Import). Don't apply `npm audit fix` suggestions that downgrade the CLI.

Verify: full run green with the app started.

---

## Phase 15: Unit tests of app code (source only)

Use the app's language and its existing test framework if any; otherwise: TypeScript/JavaScript -> Vitest; .NET -> xUnit (or the test project's framework); Java -> JUnit; Python -> pytest.

1. **Pick candidates:** pure functions with many edge cases (data helpers, validation, ID generation, auth parsing). Skip UI scripts with globals and no exports, and route handlers already covered by API tests.
2. If logic is inline in handlers, **extract it unchanged** into a module (e.g. `validation.ts` returning `{ ok: true, value } | { ok: false, message }`), keep messages identical and known bugs intact, then re-run the API/UI suites and any API collection to prove nothing changed (also keep response field order). Mention any untested edge case whose behaviour moved.
3. Isolate module state per test (Vitest: `vi.resetModules()` + `vi.importActual()`; plain dynamic `import()` fails strict `nodenext` type-checks). Stub time/randomness (`vi.spyOn(Date, 'now')`, `restoreMocks: true`).
4. Table-driven cases with exact messages; soft assertions in loops.
5. Defects as expected failures (`it.fails`); verify each fails for the right reason. Unit tests often reveal new defects (null items -> 500, ID collisions): add them to TEST_PLAN §5.
6. Keep runners apart: e.g. `vitest.config.ts` includes only `tests/unit/**/*.test.ts`, and the Playwright browser project ignores `tests/unit/` (`/[\\/]unit[\\/]/`). Add `test:unit`. Add a test-plan section with `UNIT-...` IDs.

---

## Phase 16: Gherkin scenarios

1. Candidates: business rules a non-developer recognises (main lifecycle/flow; validation rules with messages). Not technical checks (axe, layout, XSS).
2. `features/<area>.feature`: Feature with user story; Background; Scenarios; Scenario Outlines with Examples tables. Domain language, not UI mechanics. Real messages copied from the constants. Gherkin trims table cells: write "empty" / "only spaces" instead of blanks.
3. Tag each scenario with its TEST_PLAN ID (`@UI-ORD-03`) for traceability, plus `@smoke`, `@defect @known-defect-5.x` (defect scenarios describe the correct behaviour).
4. Validate syntax with the official parser in a scratch folder (`npm i @cucumber/gherkin @cucumber/messages`, parse + `compile` to count pickles) so the project gains no dependency.
5. Docs-only: README section explaining they're documentation mapped to automated tests. Runnable: stack §13 (playwright-bdd / Reqnroll / Cucumber-JVM), step definitions reusing page objects and the API client.

---

## Phase 17: CI

Triggers: pull requests to `main`, pushes to `main`, manual run. Least-privilege permissions; cancel superseded runs.

Jobs (parallel):
1. **checks:** install, static check (stack §9), unit tests if any.
2. **UI/API tests:** one job per project/suite (matrix, fail-fast off). Install only the browser needed (skip for API-only). Upload the HTML/JUnit report as an artifact even on failure, 14-day retention.
3. **Bruno** (if any): start the app in the background, poll until it answers (fail with its log after ~30 s), run with JUnit + HTML reporters, upload them and the log.

The app: if the test runner starts it (Playwright `webServer`, or the stack's server fixture), nothing extra; otherwise start it in a step before the tests.

Provider specifics:
- **GitHub Actions:** `.github/workflows/ci.yml`; current major versions of `actions/checkout`, `actions/setup-node` / `actions/setup-dotnet` / `actions/setup-java` (check the latest major with `git ls-remote --tags https://github.com/actions/<name>.git` rather than guessing; older majors run on a retiring Node runtime); `concurrency` with `cancel-in-progress`; `permissions: contents: read`; `actions/upload-artifact` with `if: ${{ !cancelled() }}`. Status badge in the README.
- **Azure DevOps:** `azure-pipelines.yml`; `trigger: [main]`, `pr: [main]`; `UseNode@1` / `UseDotNet@2` / `JavaToolInstaller@0`; publish results with `PublishTestResults@2` (JUnit/TRX) and reports with `PublishPipelineArtifact@1`; jobs per suite.
- **GitLab CI:** `.gitlab-ci.yml`; `rules` for merge requests and the default branch; use the official Playwright Docker image (`mcr.microsoft.com/playwright:<version>-noble` for Node; `mcr.microsoft.com/playwright/dotnet` / `.../java` images exist) matching the installed Playwright version; `artifacts: when: always`, `reports: junit:`.

Test settings on CI (stack §12): retries 2, forbid focused tests, a sensible worker count (2 on hosted runners), never reuse a server, CI-friendly reporters.

**Rehearse locally** with CI settings before committing (e.g. `CI=true` on another port), validate the YAML parses, check the lockfile installs cleanly. Explain in the report that the pipeline itself only runs once pushed. Optional: required status checks in branch protection.
