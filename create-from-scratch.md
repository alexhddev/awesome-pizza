# Create From Scratch: Playwright Test Suite for Awesome Pizza

This guide repeats, in order, every step used to build this repository: from an app with no tests to a Playwright suite of 115 tests with a test plan, page objects, an API client, and documented defects.

Each step shows **what** was done, the **commands**, and **why** where it matters. The steps were carried out on Windows (Git Bash / PowerShell) with Node.js and VS Code.

---

## Contents

1. [Prerequisites](#1-prerequisites)
2. [Get the app](#2-get-the-app)
3. [Initialize Playwright](#3-initialize-playwright)
4. [Install Playwright Test Agents (optional)](#4-install-playwright-test-agents-optional)
5. [Add Playwright CLI and skills (optional)](#5-add-playwright-cli-and-skills-optional)
6. [Point Playwright at the app](#6-point-playwright-at-the-app)
7. [Replace the example with a smoke test](#7-replace-the-example-with-a-smoke-test)
8. [Publish to your own GitHub repo](#8-publish-to-your-own-github-repo)
9. [Explore the app](#9-explore-the-app)
10. [Write the test plan](#10-write-the-test-plan)
11. [Add a file plan](#11-add-a-file-plan)
12. [Decide where the tests live](#12-decide-where-the-tests-live)
13. [Implement the first spec (menu)](#13-implement-the-first-spec-menu)
14. [Review and refine the first spec](#14-review-and-refine-the-first-spec)
15. [Create CLAUDE.md and coding standards](#15-create-claudemd-and-coding-standards)
16. [Implement the rest of the plan](#16-implement-the-rest-of-the-plan)
17. [Stabilize and verify](#17-stabilize-and-verify)
18. [Update the docs](#18-update-the-docs)
19. [Commit, push and merge](#19-commit-push-and-merge)
20. [Final result](#20-final-result)
21. [Add Swagger UI API docs](#21-add-swagger-ui-api-docs)
22. [Add a Bruno collection](#22-add-a-bruno-collection)
23. [Add unit tests with Vitest](#23-add-unit-tests-with-vitest)
24. [Write Gherkin scenarios](#24-write-gherkin-scenarios)
25. [Set up CI with GitHub Actions](#25-set-up-ci-with-github-actions)

---

## 1. Prerequisites

- Node.js 18+ and npm
- Git
- VS Code (optional; the REST Client extension can run `requests.http`)
- GitHub account
- GitHub CLI (`gh`), only needed if you want to create repos from the terminal

Install GitHub CLI on Windows:

```powershell
winget install --id GitHub.cli -e
```

Open a **new** terminal afterwards so `gh` is on the `PATH`. If it still isn't found, run it by its full path:

```powershell
& "C:\Program Files\GitHub CLI\gh.exe" auth login
```

Choose **GitHub.com → HTTPS → authenticate Git: Yes → Login with a web browser**, paste the code in the browser, and click **Authorize GitHub CLI**. Check it worked:

```powershell
gh auth status
```

---

## 2. Get the app

The system under test is the Awesome Pizza app: an Express API (`api/server.ts`) that also serves a vanilla-JS UI (`ui/`) on port 3000.

```bash
git clone https://github.com/alexhddev/awesome-pizza.git pizza-app-playwright-tests
cd pizza-app-playwright-tests
npm install
npm start          # http://localhost:3000
```

---

## 3. Initialize Playwright

Run the official initializer from the repo root, without prompts: TypeScript, tests in `tests/`, Chromium only.

```bash
npm init playwright@latest -- --quiet --lang=ts --browser=chromium
```

> `--install-deps=false` is **not** a valid option and makes the command fail. Leave it out.

This adds `@playwright/test` as a dev dependency, downloads Chromium, and creates `playwright.config.ts` and `tests/example.spec.ts`. It also adds Playwright's output folders (`test-results/`, `playwright-report/`, …) to `.gitignore`.

---

## 4. Install Playwright Test Agents (optional)

Playwright 1.56+ comes with three AI agents that can do the planning, writing and fixing of tests for you:

| Agent | What it does |
|---|---|
| **planner** | Explores the running app in a browser and writes a Markdown test plan to `specs/` |
| **generator** | Turns a plan into Playwright test files, checking selectors and assertions against the live app as it goes |
| **healer** | Runs failing tests, debugs them in the browser, and fixes them (or marks them skipped if the feature is broken) |

Generate the agent definitions for your AI tool from the repo root:

```bash
npx playwright init-agents --loop=claude
```

Other `--loop` values: `vscode` (GitHub Copilot in VS Code), `copilot`, `codex`, `opencode`, `vscode-legacy`.

With `--loop=claude` it creates:

| File | Purpose |
|---|---|
| `.claude/agents/playwright-test-planner.md` | planner subagent |
| `.claude/agents/playwright-test-generator.md` | generator subagent |
| `.claude/agents/playwright-test-healer.md` | healer subagent |
| `.mcp.json` | registers the `playwright-test` MCP server (`npx playwright run-test-mcp-server`) that the agents use to drive the browser |
| `specs/README.md` | folder for the planner's test plans |
| `tests/seed.spec.ts` | seed test the agents copy their setup from |

**Make the seed test useful.** The generated seed is empty. Agents run it first to set up the page, so point it at the app:

```ts
import { test, expect } from '@playwright/test';

test.describe('Seed', () => {
  test('seed', async ({ page }) => {
    await page.goto('/');
  });
});
```

Once the shared fixtures exist (step 13), import `test` and `expect` from `./support/fixtures` instead, so the agents use the page objects too. The seed is an ordinary test and also runs with the rest of the suite.

**Use them**
1. Restart Claude Code so it loads `.mcp.json` and the new subagents, and approve the `playwright-test` MCP server when asked.
2. Start the app (`npm start`).
3. Ask for an agent by name, for example:
   - "Use the playwright-test-planner agent to explore http://localhost:3000 and save a test plan for ordering a pizza to specs/ordering.md"
   - "Use the playwright-test-generator agent to create tests for specs/ordering.md"
   - "Use the playwright-test-healer agent to fix the failing tests in tests/ui/cart.spec.ts"

> Re-run `npx playwright init-agents --loop=claude` after upgrading Playwright, so the agent definitions match the new version.

In this project, the test plan and tests (steps 9–17) were written by working with Claude Code directly. The agents are an alternative way to do those steps.

---

## 5. Add Playwright CLI and skills (optional)

[Playwright CLI](https://www.npmjs.com/package/@playwright/cli) (`playwright-cli`) drives a real browser from the command line: `open`, `goto`, `snapshot`, `click e15`, `fill`, `screenshot`, tracing, request mocking, sessions and more. Its **skill** teaches Claude Code those commands, so the agent can explore the app, debug a failing test or check a fix in the browser by running shell commands. It's a lighter alternative to wiring up a browser MCP server.

**1. Install the CLI**

Either install it globally:

```bash
npm install -g @playwright/cli@latest
playwright-cli --version
```

or use the copy built into the project's Playwright (1.59 or newer) without installing anything:

```bash
npx --no-install playwright --version   # must be 1.59+
npx playwright cli --help
```

With the local copy, write `npx playwright cli` wherever this guide says `playwright-cli`.

**2. Install the skill**

From the repo root:

```bash
playwright-cli install --skills
```

This adds `.claude/skills/playwright-cli/`:

| File | Content |
|---|---|
| `SKILL.md` | command reference and workflows the agent reads |
| `references/*.md` | deeper guides: element attributes, Playwright tests, request mocking, running code, sessions, storage state, test generation, tracing, video recording, PR attachments |

Options: `--skills=agents` installs it for other coding agents instead of Claude Code, and `--global` (`-g`) installs it into your home directory, so every project gets it.

**3. Ignore its output folder**

The CLI saves snapshots, screenshots and session data to `.playwright-cli/`. Keep it out of Git, because it can contain cookies or other credentials:

```gitignore
# Playwright CLI output (may contain credentials)
.playwright-cli/
```

**4. Use it**

Restart Claude Code so it picks up the skill, start the app (`npm start`), and ask in plain language, for example:
- "Use playwright-cli to open http://localhost:3000, add a Margherita Pizza to the cart and show me a snapshot"
- "Use playwright-cli to reproduce the failing UI-CART-04 test and tell me what the page shows"

Or run it yourself:

```bash
playwright-cli open http://localhost:3000
playwright-cli snapshot          # accessibility tree; elements get refs like e20
playwright-cli click e20         # click by ref
playwright-cli screenshot
playwright-cli close
```

Commit `.claude/skills/playwright-cli/` if the whole team should get the skill. Leave it uncommitted if it's just for you.

---

## 6. Point Playwright at the app

In `playwright.config.ts`, uncomment and set the following:

```ts
use: {
  baseURL: 'http://localhost:3000',
  trace: 'on-first-retry',
},

webServer: {
  command: 'npm run start',
  url: 'http://localhost:3000',
  reuseExistingServer: !process.env.CI,
},
```

**Why:** tests can call `page.goto('/')`, and Playwright starts the app itself. Locally it reuses a server that's already running. If that server is running old code, stop it first.

Add an npm script:

```bash
npm pkg set scripts.test:e2e="playwright test"
```

---

## 7. Replace the example with a smoke test

Delete `tests/example.spec.ts`, which tests playwright.dev, and add `tests/smoke.spec.ts` with one UI check and one API check:

```ts
test('home page loads', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/Awesome Pizza/);
});

test('daily menu API responds', async ({ request }) => {
  const response = await request.get('/api/daily-menu');
  expect(response.ok()).toBeTruthy();
});
```

```bash
npx playwright test --reporter=list     # 2 passed
```

Commit:

```bash
git add -A
git commit -m "Add Playwright e2e test setup"
```

---

## 8. Publish to your own GitHub repo

The clone's `origin` points to the original author's repo, so don't push there. Instead:

1. **Fork** `alexhddev/awesome-pizza` on GitHub and rename the fork to `pizza-app-playwright-tests` (**Settings → General → Repository name**), or create an empty public repo with that name. The new name says what the repo holds: Playwright tests for a pizza app.
2. Repoint the remotes so the original stays available as `upstream`:

```bash
git remote rename origin upstream
git remote add origin https://github.com/<your-user>/pizza-app-playwright-tests.git
git push -u origin main
```

Check:

```bash
git remote -v
#   origin    https://github.com/<your-user>/pizza-app-playwright-tests.git
#   upstream  https://github.com/alexhddev/awesome-pizza.git
```

---

## 9. Explore the app

Before planning tests, learn what the app does. Two complementary ways:

**Read the code**
- `api/server.ts`: routes, validation rules, status codes, auth logic
- `api/database.ts`: in-memory data, the seeded orders `order-001`…`003`, the ID format
- `model/Model.ts`: the `order` and `menu_entry` types
- `ui/index.html` + `ui/script.js`: UI sections, button-enabling rules, toasts, how HTML is rendered
- `requests.http`: sample API calls, including auth tokens

**Use the app** (manually, or with the Playwright MCP browser tools): load the page, add a pizza, enter a name, place an order, and check the order details and the console.

**What we found**
- UI sections: header with a theme toggle, menu (5 pizzas with +/−), cart and Place Order, order lookup with status actions, toasts.
- API: `GET /api/daily-menu`, `GET|PUT /api/orders/:id`, `POST /api/orders`, `GET /api/protected`, `GET /api/admin`.
- All data is **in memory** and shared by every test. It resets only when the server restarts.
- Code smells to confirm later: `innerHTML` with user data (XSS), an unsigned admin token, no status transition rules, and order IDs that aren't URL-encoded.

---

## 10. Write the test plan

Create `TEST_PLAN.md` at the repo root. Sections:

1. **What the application does:** UI features and API endpoints
2. **Scope:** in and out of scope
3. **Approach & conventions:** test isolation (each test creates its own order and never changes the seeded ones), API-first for business rules, role and label locators, tags (`@smoke`, `@security`)
4. **Test cases:** tables with an ID, case, expected result and priority (P1–P3), grouped as `API-MENU`, `API-CRT`, `API-GET`, `API-UPD`, `API-AUTH`, `UI-MENU`, `UI-CART`, `UI-ORD`, `UI-MGT`, `UI-THM` / `UI-NTF` / `UI-RSP` / `UI-A11Y`, and `E2E`
5. **Risks & suspected defects**
6. **Environment & execution**
7. **Entry / exit criteria**
8. **Suggested implementation order**

**Rule:** the plan only proposes tests at this stage. Don't write any tests yet.

---

## 11. Add a file plan

Add **§9 File plan** to `TEST_PLAN.md`, so every test case has a home before any code is written:

```
tests/
├── api/        *.api.spec.ts      (request fixture only, no browser)
├── ui/         one spec per UI area
├── e2e/        journeys that cross the UI and the API
├── security/   checks that confirm the suspected defects
├── smoke.spec.ts
└── support/
    ├── fixtures.ts                  extended `test` with page objects + API client
    ├── api/orders-client.ts
    ├── pages/*.section.ts | *.component.ts
    └── data/constants.ts, builders.ts, types.ts
```

It also includes:
- A **spec file → test ID** table, with the tags for each file
- **Naming:** each test title starts with its plan ID, so `--grep UI-MENU-03` runs one case
- **Known-defect rule:** a test asserts the *correct* behaviour and is marked `test.fail()`
- What each support file is responsible for
- The planned config: projects `api`, `chromium`, `mobile`, plus npm scripts

---

## 12. Decide where the tests live

**Decision:** keep the tests in the same repo as the app.

- The tests match the code at every commit, and one command runs everything (`webServer` starts the app).
- A single CI job can check each change.
- Tests can reuse the app's types (`model/Model.ts`).

A separate repo only makes sense for testing deployed environments, for one suite covering several apps, or for a separate QA team. A middle option, if dependencies ever get in the way, is an `e2e/` folder with its own `package.json`.

---

## 13. Implement the first spec (menu)

Build only the support code the first spec needs:

| File | Purpose |
|---|---|
| `tests/support/data/constants.ts` | menu names, title, API paths, UI messages |
| `tests/support/pages/menu.section.ts` | `card(name)`, `image(name)`, `description(name)`, `quantity(name)`, `increase()`, `decrease()` |
| `tests/support/pages/header.component.ts` | title, theme toggle, `notification` toast |
| `tests/support/fixtures.ts` | `test.extend` exposing `menu` and `header` |

Then write `tests/ui/menu.spec.ts` (UI-MENU-01…05):
- **01:** title and headings are visible, 5 cards are shown, no console errors
- **02:** cards match the API data
- **03:** images load and have matching alt text
- **04:** when image requests are blocked (`page.route('**/assets/**', r => r.abort())`), the SVG placeholder is shown
- **05:** a failed menu API call (mocked with `page.route`) shows an error toast

Run it repeatedly to catch flakiness:

```bash
npx playwright test tests/ui/menu.spec.ts --repeat-each=3
```

---

## 14. Review and refine the first spec

Review your own tests critically. The fixes we made:

| Problem | Fix |
|---|---|
| Checked for console errors before the images had loaded | Wait for every image first (`menu.expectImagesLoaded()`, using `expect.poll` on `naturalWidth`) |
| Compared the UI with a *second* API call | Capture the page's own response with `page.waitForResponse` |
| Read text once with `allTextContents()` | Use a retrying assertion: `expect(locator).toHaveText([...])` |
| Assertion tied to the image path (`/^assets\//`) | Assert "not the placeholder" instead |
| The toast's `error` class stays after it hides | Also assert the `show` class |
| Missing failure type | Table of 3 cases: `success:false`, non-JSON 502 page, network abort |
| One failing item hid the others | `expect.soft` in loops |

---

## 15. Create CLAUDE.md and coding standards

Run `/init` in Claude Code to create `CLAUDE.md`, then edit it to cover:
- **Commands:** start the app; run tests by file, by ID (`--grep`) or by tag; reports; type-check command
- **Gotchas:** `reuseExistingServer`, no build step or linter, scripts the README lists that don't exist
- **App architecture:** one Express app serves both the UI and the API, in-memory seeded data, the response envelope `{ success, data?, error?, message }`
- **Test conventions:** import `test` from the fixtures, shared constants, test isolation
- **TypeScript coding standards**, taken from the existing code:
  - 4-space indentation in app code, 2-space in tests and config
  - single quotes and semicolons
  - PascalCase types; the existing snake_case model types stay as they are
  - `UPPER_SNAKE` + `as const` for constant tables
  - file-name endings by role (`*.spec.ts`, `*.api.spec.ts`, `*.section.ts`, `*.component.ts`)
  - page-object structure, accessible locators first, `expect.soft`, case tables
- **Git:** push to `origin` only

---

## 16. Implement the rest of the plan

### 16.1 Probe the API first

Tests for suspected defects must match what the app *really* does, so probe with `curl` before writing them:

```bash
B=http://localhost:3000
curl -s -o /dev/null -w "%{http_code}\n" -X POST $B/api/orders -H 'Content-Type: application/json' -d '{bad'   # 400 (HTML)
curl -s -w " %{http_code}\n" $B/api/admin -H "Authorization: Bearer $(printf null | base64)"                     # 500 + stack trace
curl -s -w " %{http_code}\n" $B/api/admin -H "Authorization: Bearer $(printf '{"role":"admin","x":1}' | base64)"  # 200 (forged token works)
curl -s -o /dev/null -w "%{http_code}\n" "$B/api/orders/order-001?x=1"                                           # 200
curl -s -i -X OPTIONS $B/api/orders | head -6                                                                    # CORS headers
```

### 16.2 Install the accessibility scanner

```bash
npm i -D @axe-core/playwright
```

### 16.3 Finish the support layer

| File | Adds |
|---|---|
| `support/data/types.ts` | re-exports `order` / `menu_entry` from `model/Model.ts` as `Order`, `MenuEntry`, `OrderStatus`, plus `ApiBody<T>` |
| `support/data/constants.ts` | statuses, seeded IDs, tokens, API and UI messages, toast duration |
| `support/data/builders.ts` | `uniqueSender()`, `buildOrder(overrides)`, `makeToken(payload)` |
| `support/api/orders-client.ts` | `OrdersApi` class: raw-response methods + `seedOrder()` / `seedOrderWithStatus()` |
| `support/pages/order-form.section.ts` | name input, cart rows, total, Place Order |
| `support/pages/order-management.section.ts` | `lookUp()`, `field(label)`, status badge, item rows, action buttons |
| `support/fixtures.ts` | adds `orderForm`, `orderMgmt`, `ordersApi` |

### 16.4 Write the specs

| Folder | Specs |
|---|---|
| `tests/api/` | `menu`, `orders-create`, `orders-read`, `orders-update`, `auth` (`*.api.spec.ts`) |
| `tests/ui/` | `cart`, `place-order`, `order-management`, `theme`, `notifications`, `responsive`, `accessibility` |
| `tests/e2e/` | `order-lifecycle` |
| `tests/security/` | `xss`, `business-rules` |

Techniques used:
- **Validation cases as data tables** with a `for` loop, instead of copy-pasted tests
- **Mocked failures:** `page.route(..., r => r.fulfill({ status: 400, json }))` or `r.abort('failed')`
- **Request checks:** `page.waitForRequest(...)` and then `request.postDataJSON()`
- **No sleeps for timers:** `page.clock.install()` and then `page.clock.runFor(ms)` for the 3-second toast
- **Keyboard-only flow:** a `tabTo(page, locator)` helper that presses Tab until the element is focused
- **Accessibility:** `new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()`, failing only on serious or critical issues
- **Known defects:** assert the correct behaviour, with `test.fail(true, 'Known defect TEST_PLAN §5.x: …')`

### 16.5 Configure projects and scripts

`playwright.config.ts`:

```ts
projects: [
  { name: 'api', testMatch: /.*\.api\.spec\.ts/ },
  {
    name: 'chromium',
    testIgnore: [/.*\.api\.spec\.ts/, /responsive\.spec\.ts/],
    use: { ...devices['Desktop Chrome'] },
  },
  { name: 'mobile', testMatch: /responsive\.spec\.ts/, use: { ...devices['Pixel 5'] } },
],
```

npm scripts:

```bash
npm pkg set scripts.test:api="playwright test --project=api" \
  scripts.test:ui="playwright test --project=chromium --project=mobile" \
  scripts.test:smoke="playwright test --grep @smoke" \
  scripts.test:security="playwright test --grep @security" \
  scripts.report="playwright show-report"
```

---

## 17. Stabilize and verify

### 17.1 Run, fix, repeat

```bash
npx playwright test --reporter=line --repeat-each=3
```

Problems found and fixed:

| Symptom | Cause | Fix |
|---|---|---|
| Item rows didn't match `"Margherita Pizza×2"` | Whitespace between spans normalizes to a space | Expect `"Margherita Pizza ×2"` |
| Light-theme axe scan failed | **Real defect:** `#ff6b35` headings on white = 2.84:1 (< 3:1) | `test.fail(theme === 'light', …)` and recorded in TEST_PLAN §5 |
| Dark-theme axe scan failed now and then | 0.3 s CSS colour transitions; axe measured mid-fade | Wait until `document.getAnimations()` are no longer running before scanning |
| XSS check depended on timing | `onerror` fires asynchronously | Assert structurally: no `<img>` element inside the details panel |

### 17.2 Type-check

There's no `tsconfig.json`, so pass the options on the command line:

```bash
npx tsc --noEmit --strict --types node --target es2022 --module nodenext \
  --moduleResolution nodenext --skipLibCheck --lib es2022,dom $(find tests -name '*.ts') playwright.config.ts
```

### 17.3 Make sure expected failures fail for the right reason

`test.fail()` passes on *any* failure, typos included. Temporarily replace it with a no-op in throwaway copies, run them, and read the real errors:

```bash
mkdir -p tests/zz-verify
for f in tests/security/*.spec.ts tests/ui/accessibility.spec.ts; do
  sed 's/test\.fail(/((..._a: unknown[]) => {})(/' "$f" > "tests/zz-verify/$(basename "$f")"
done
npx playwright test tests/zz-verify --project=chromium --reporter=list
rm -rf tests/zz-verify
```

Each one should fail on the intended assertion (e.g. `Expected: 400, Received: 200`).

**Final result:** 115 tests in 17 files; 345/345 passed over 3 repeated runs; 15 expected failures, each confirmed to fail for the right reason.

---

## 18. Update the docs

- **TEST_PLAN.md:** set the status to *Implemented*, record the confirmed defects and new findings (heading contrast, keyboard focus loss, stack trace on 500), and update §9 to match the code you actually wrote.
- **CLAUDE.md:** new scripts and projects, fixtures and helpers, the transition and whitespace notes, the corrected type-check command (`--types node`), and the line-ending note.

---

## 19. Commit, push and merge

Work on a branch and commit in logical pieces:

```bash
git checkout -b add-menu-tests

git add TEST_PLAN.md CLAUDE.md
git commit -m "Add test plan and CLAUDE.md"

git add tests/
git commit -m "Add menu UI tests with page objects and fixtures"

git push -u origin add-menu-tests

# ...after implementing the rest:
git add package.json package-lock.json playwright.config.ts tests/
git commit -m "Implement remaining test plan cases"
git add TEST_PLAN.md CLAUDE.md
git commit -m "Update test plan and CLAUDE.md for implemented suite"
git push
```

Merge into `main`. Open a pull request on GitHub, or fast-forward locally:

```bash
git fetch origin
git checkout main
git merge --ff-only add-menu-tests
git push origin main
```

> If `git fetch` fails with "Empty reply from server", it's a temporary network error. Retry it.

---

## 20. Final result

```
pizza-app-playwright-tests/
├── api/ ui/ model/                 # the app (unchanged)
├── playwright.config.ts            # projects: api, chromium, mobile
├── TEST_PLAN.md                    # plan, defects, file plan
├── CLAUDE.md                       # guidance for Claude Code
├── create-from-scratch.md          # this guide
└── tests/
    ├── api/        5 specs
    ├── ui/         8 specs
    ├── e2e/        1 spec
    ├── security/   2 specs
    ├── smoke.spec.ts
    └── support/    fixtures, API client, page objects, data
```

**Everyday commands**

```bash
npm run test:e2e                      # everything
npm run test:api                      # API only
npm run test:ui                       # browser (desktop + mobile)
npm run test:smoke                    # @smoke
npm run test:security                 # @security (known defects)
npx playwright test --grep UI-CART-03 # one case by ID
npx playwright test --ui              # interactive mode
npm run report                        # HTML report
```

**Defects documented by the suite** (see TEST_PLAN §5): stored XSS in order details, forgeable admin token, no status transition rules, no validation of item names or quantities, `null` token → 500 with a stack trace, order IDs not URL-encoded in lookups, apostrophes breaking the cart, and low heading contrast in light mode.

---

## 21. Add Swagger UI API docs

No new npm packages are needed: a hand-written OpenAPI spec, plus a Swagger UI page loaded from a pinned CDN version.

1. **`swagger.json`** (repo root): OpenAPI 3.0.3 spec for all 6 operations, with tags (Menu, Orders, Auth), a `BearerAuth` scheme, shared schemas (`Order`, `OrderItem`, `OrderCreate`, `OrderUpdate`, envelopes), real examples, and every error message. It documents **actual** behaviour, including known defects (fractional quantities, no transition rules, `null` token → 500).
   - Use `"servers": [{ "url": "/" }]` so "Try it out" calls whichever host and port serve the docs.
2. **`ui/api-docs.html`**: loads `swagger-ui-dist@5.17.14` from unpkg and points it at `/api-docs/swagger.json`.
3. **Routes** in `api/server.ts`:

   ```ts
   app.get('/api-docs', (req, res) => {
       res.sendFile(path.join(__dirname, '../ui/api-docs.html'));
   });

   app.get('/api-docs/swagger.json', (req, res) => {
       res.sendFile(path.join(__dirname, '../swagger.json'));
   });
   ```

4. **Check** that every `$ref` resolves, then open http://localhost:3000/api-docs and run "Try it out" on `POST /api/orders` (expect 201).
5. **Test** it: `tests/api/docs.api.spec.ts` (API-DOCS-01/02) checks the page and that the spec lists exactly the implemented operations.
6. **Port-aware config:** `playwright.config.ts` reads `PORT`, so you can test new server code without stopping a running dev server:

   ```bash
   PORT=3456 npx playwright test
   ```

> Restart `npm start` after changing `api/server.ts`. A server that's already running keeps serving the old routes, and `reuseExistingServer` will test against it.

Also fixed along the way: UI-NTF-01 was flaky because `page.clock.install()` keeps time flowing. The test now calls `page.clock.pauseAt(...)` before showing the toast.

---

## 22. Add a Bruno collection

[Bruno](https://www.usebruno.com/) keeps API requests as plain-text `.bru` files in the repo, so they're versioned with the code.

**Layout** (`bruno/`):

```
bruno/
├── bruno.json                 # collection manifest
├── collection.bru             # collection docs
├── environments/local.bru     # baseUrl, seededOrderId, adminToken, userToken
├── Menu/                      # 1 request
├── Orders/                    # create → get → update sender/contents/status → full/empty update
├── Order Validation/          # 400/404 cases
├── Auth/                      # /api/protected and /api/admin
├── Order Lifecycle/           # RECEIVED → DELIVERING → DELIVERED, and a cancel
├── Known Defects/             # asserts CURRENT buggy behaviour (§5)
└── Docs/                      # /api-docs and the OpenAPI spec
```

Each folder has a `folder.bru` with a `seq` to fix the run order.

**Conventions**
- Every request has a `tests {}` block written with chai: `expect(res.getStatus()).to.equal(201)`.
- Requests that create an order save its id in `script:post-response`, but only after checking it worked (`if (res.getStatus() === 201 && body && body.data) bru.setVar("orderId", body.data.id)`); otherwise the script logs the response instead of crashing. Later requests use `{{orderId}}`.
- JSON requests set `Content-Type: application/json` explicitly. Without it, some clients (the Bruno VS Code extension, in our case) send a body the server doesn't parse, and the API answers 500 (TEST_PLAN §5.12).
- Each folder creates its own orders, so folders can run alone. The seeded orders are only read.
- Bruno has no "expected failure", so **Known Defects** asserts today's behaviour, with test names like `DEFECT 5.3: … (should be 400)`. When a defect is fixed, that test fails: update it to expect the correct result.
- Tokens that are hard to type (forged admin, `null`, "not json") are stored as precomputed base64 strings.

**Run it**

```bash
npm i -D @usebruno/cli
npm pkg set scripts.test:bruno="cd bruno && bru run --env local"

npm start                                                        # in another terminal
npm run test:bruno                                               # 44 requests, 83 tests
npm run test:bruno -- --env-var baseUrl=http://localhost:3456    # another port
```

Or open the `bruno/` folder in the Bruno app and pick the **local** environment.

> `@usebruno/cli` brings in dev-only dependencies that `npm audit` flags. npm's suggested fix downgrades the CLI (a breaking change), so they were left as they are.

---

## 23. Add unit tests with Vitest

Playwright tests the app from the outside. Unit tests check the server-side helpers directly: no server, no browser, and the whole set runs in about a second.

**Choose what to unit-test.** Good candidates are plain functions with many edge cases:
- `api/database.ts`: `generateOrderId`, `findOrderById`, `updateOrderById` and `addOrder`. They can be tested as they are.
- The order validation in `api/server.ts`. It was written inline in the POST and PUT handlers, so it is moved into a module first (see below).

The front-end `ui/script.js` is left out: it's a browser script with globals and no exports, and the Playwright UI tests already cover it.

**1. Install Vitest and add a script**

```bash
npm i -D vitest@^3
npm pkg set scripts.test:unit="vitest run"
```

**2. Configure it** in `vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    // Undo vi.spyOn() mocks (Date.now, Math.random) after every test.
    restoreMocks: true,
  },
});
```

**3. Keep Playwright away from the unit tests.** Playwright's default pattern also matches `*.test.ts`, so the `chromium` project would try to run them. Add `tests/unit/` to its `testIgnore` in `playwright.config.ts`:

```ts
testIgnore: [/.*\.api\.spec\.ts/, /responsive\.spec\.ts/, /[\/]unit[\/]/],
```

The `[\/]` matches both `/` and Windows `\` path separators.

**4. Extract the validation.** Create `api/validation.ts` with `validateNewOrder(body)` (POST) and `validateOrderUpdate(body)` (PUT). Each returns `{ ok: true, value }` or `{ ok: false, message }`, and the messages are in `VALIDATION_MESSAGES`. The handlers then shrink to:

```ts
const validation = validateNewOrder(req.body);
if (!validation.ok) {
    return res.status(400).json({ success: false, error: 'Bad request', message: validation.message });
}
```

Move the rules **unchanged**, known defects included. The unit tests document those defects; they don't fix them. Re-run the Playwright and Bruno suites afterwards to show the API behaves exactly as before.

**5. Write the tests** in `tests/unit/` (`*.test.ts`, IDs from TEST_PLAN §4.12):

| File | Covers |
|---|---|
| `database.test.ts` | UNIT-DB-01…13: the id format with `Date.now`/`Math.random` stubbed, exact-match lookup, merge-only updates (unknown id → `null`, other orders untouched), and `addOrder` |
| `validation.test.ts` | UNIT-VAL-01…14: tables of invalid senders, contents, items and statuses, each with its exact message; POST ignores `status`/`id`; PUT can't change the id; the first problem wins |

Tips:
- `api/database.ts` keeps orders in a module-level array. Load a fresh copy for each test so changes don't leak between tests:

  ```ts
  type Database = typeof import('../../api/database');
  let db: Database;

  beforeEach(async () => {
    vi.resetModules();
    db = await vi.importActual<Database>('../../api/database');
  });
  ```

  A plain `await import('../../api/database')` works at runtime but fails the strict `nodenext` type check (it wants a `.js` extension).
- Stub time and randomness with `vi.spyOn(Date, 'now').mockReturnValue(...)` and `vi.spyOn(Math, 'random')`; `restoreMocks` undoes the stubs after each test.
- Mark tests for known defects with `it.fails(...)`, Vitest's equivalent of `test.fail()`. As in step 17.3, temporarily change them to `it(...)` once, to see each one fail for the right reason.

**6. Run them**

```bash
npm run test:unit      # 33 tests, about 1-2 s
npx vitest             # watch mode while editing
```

The unit tests found two new defects, now in TEST_PLAN §5:
- **5.13:** a `null` order item makes the API answer 500 instead of 400.
- **5.14:** two orders created in the same millisecond get the same id 1 time in 1000.

---

## 24. Write Gherkin scenarios

Gherkin (`Given / When / Then`) describes behaviour in plain language, so product owners, managers or interviewers can read it without reading code. Here the scenarios are **documentation**: the Playwright and Vitest tests stay the automation.

**1. Pick the right candidates.** Gherkin suits business rules that someone outside the team would recognise:
- **Order lifecycle:** placing an order, then RECEIVED → DELIVERING → DELIVERED, or a cancel. It crosses the UI and the API, and the status rules fit a table.
- **Order validation:** each invalid input and its exact error message, which is naturally data-driven.

Poor fits: accessibility scans, responsive layout and XSS checks. They're technical, and Gherkin adds nothing there.

**2. Write the feature files** in `features/`:

| File | Scenarios | Covers |
|---|---|---|
| `order-lifecycle.feature` | 17 | Placing an order, the Place Order button rule, actions per status, delivery, cancel, unknown order, plus §5.3 |
| `order-validation.feature` | 21 | Valid order, trimming, client can't set status or id, invalid inputs with their messages, plus §5.4, §5.12 and §5.13 |

(Counts are after Scenario Outlines expand their Examples rows.)

Guidelines used:
- **Domain language, not UI mechanics:** "When I place the order", not "When I click #place-order-btn".
- **Show the main Gherkin features:** a `Background`, plain `Scenario`s, and `Scenario Outline`s with `Examples` tables for the status-to-actions rule, the button truth table and the validation messages.
- **Real wording:** copy messages from `tests/support/data/constants.ts`, for example "Order placed successfully! Order ID:".
- **Traceability tags:** tag each scenario with its TEST_PLAN ID (`@UI-ORD-03`, `@API-CRT-05`). The same ID starts the title of the test that automates it, so `npx playwright test --grep UI-ORD-03` runs the matching test.
- **Defects:** tag them `@defect @known-defect-5.3` and describe the *correct* behaviour, the same approach as `test.fail()`.
- **Cell whitespace:** Gherkin trims table cells, so write values like "empty" or "only spaces" instead of leaving blanks.

A typical outline:

```gherkin
@UI-MGT-05 @UI-MGT-07 @UI-MGT-08
Scenario Outline: Available actions depend on the order status
  Given an order with status "<status>"
  When I look up the order
  Then I see the actions "<actions>"

  Examples:
    | status     | actions                          |
    | RECEIVED   | Mark as Delivering, Cancel Order |
    | DELIVERING | Mark as Delivered                |
    | DELIVERED  | none                             |
    | CANCELED   | none                             |
```

**3. Check the syntax** with the official parser. Install it in a scratch folder so the project gains no dependency:

```bash
npm i @cucumber/gherkin @cucumber/messages   # in a scratch folder
# parse each file and count the scenarios ("pickles") it compiles to
```

**4. Document them** in the README: what each file covers, and that they're documentation, not a runnable suite.

**Making them runnable (optional):** add [playwright-bdd](https://github.com/vitalets/playwright-bdd), write step definitions that call the existing page objects and `ordersApi`, and let it generate Playwright tests from the `.feature` files. Only worth it if non-developers will actually read or write the scenarios. Otherwise it's a second layer to maintain.

---

## 25. Set up CI with GitHub Actions

One workflow, `.github/workflows/ci.yml`, runs every layer on each **pull request to `main`** and each **push to `main`** (plus a manual **Run workflow** button).

**Jobs** (they run in parallel):

| Job | What it does | Artifacts |
|---|---|---|
| `checks` | `npm ci` → strict type check → `npm run test:unit` | — |
| `playwright` | A matrix with one job per project (`api`, `chromium`, `mobile`). Installs Chromium (skipped for `api`), then `npx playwright test --project=<name>` | `playwright-report-<project>` |
| `bruno` | Starts the app in the background, waits until `/api/daily-menu` answers, runs `npm run test:bruno` with JUnit and HTML reporters | `bruno-results` |

**1. Create the workflow.** The key parts:

```yaml
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:

concurrency:                       # a newer push cancels the run in progress
  group: ci-${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

jobs:
  playwright:
    strategy:
      fail-fast: false             # one failing project doesn't cancel the others
      matrix:
        project: [api, chromium, mobile]
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v6
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - if: matrix.project != 'api'
        run: npx playwright install --with-deps chromium
      - run: npx playwright test --project=${{ matrix.project }}
      - if: ${{ !cancelled() }}    # upload the report even when tests fail
        uses: actions/upload-artifact@v6
        with:
          name: playwright-report-${{ matrix.project }}
          path: playwright-report/
```

Notes:
- **Type check:** there's no `tsconfig.json`, so the job passes the files from `git ls-files 'api/*.ts' 'model/*.ts' 'tests/*.ts'` to the same `tsc` command as step 17.2.
- **The app:** Playwright starts it itself through `webServer` (on CI it never reuses one). Bruno doesn't, so that job runs `npm start > server.log 2>&1 &` and polls with `curl` before running the collection. A process started in the background keeps running into the next step.
- **Bruno paths:** `test:bruno` runs inside `bruno/`, so report paths are relative to it: `--reporter-junit ../bruno-results.xml --reporter-html ../bruno-report.html`.
- **Action versions:** use the current major versions (`v6` here). Older majors run on a Node version GitHub is retiring.

**2. Make the Playwright config CI-aware** (`playwright.config.ts`):

```ts
forbidOnly: !!process.env.CI,
retries: process.env.CI ? 2 : 0,
/* Tests create their own orders, so they can share a server; 2 workers suit GitHub's hosted runners. */
workers: process.env.CI ? 2 : undefined,
reporter: process.env.CI
  ? [['github'], ['list'], ['html', { open: 'never' }]]
  : 'html',
```

The `github` reporter turns failures into annotations on the pull request's changed files.

**3. Ignore the CI outputs** in `.gitignore`: `/bruno-results.xml`, `/bruno-report.html`, `/server.log`.

**4. Rehearse locally before pushing.** `CI=true` switches on the CI settings, and `PORT` avoids clashing with a dev server:

```bash
CI=true PORT=3456 npx playwright test     # 118 passed, with 2 workers and the github reporter
npm ci --dry-run                          # the lockfile matches package.json
```

**5. Push and check.** Open a pull request: the **Checks** tab shows five jobs (`checks`, three `playwright` jobs, `bruno`). Download a report from the run's **Artifacts** section and open `index.html`.

**6. Optional:**
- Add a status badge to the README: `![CI](https://github.com/<your-user>/<repo>/actions/workflows/ci.yml/badge.svg)`.
- To make the checks block merging, add them as **required status checks** in a branch protection rule for `main` (**Settings → Branches**).
