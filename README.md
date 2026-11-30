# Pizza App Playwright Tests

[![CI](https://github.com/ViktorVakareev/pizza-app-playwright-tests/actions/workflows/ci.yml/badge.svg)](https://github.com/ViktorVakareev/pizza-app-playwright-tests/actions/workflows/ci.yml)

Playwright + TypeScript test suite for a small Express/vanilla JS pizza-ordering app: UI, API, E2E, accessibility (axe), mobile and security tests built from a written test plan, plus Vitest unit tests, a Bruno API collection and Swagger docs. Known app defects are documented as expected-failure tests.

**Topics:** `playwright` · `typescript` · `test-automation` · `e2e-testing` · `api-testing` · `vitest` · `unit-testing` · `bruno` · `swagger` · `openapi` · `accessibility-testing` · `axe-core` · `page-object-model` · `express` · `nodejs` · `qa` · `test-plan` · `security-testing` · `claude-code`

## Contents

- [Test layers](#test-layers)
- [Project structure](#project-structure)
- [Setup](#setup)
- [Running the tests](#running-the-tests)
- [Continuous integration](#continuous-integration)
- [Conventions](#conventions)
- [Known defects](#known-defects)
- [Editor and AI tooling](#editor-and-ai-tooling)
- [The app under test](#the-app-under-test)
- [Further reading](#further-reading)

## Test layers

The fastest checks run first; each layer covers what the one below it can't.

| Layer | Tool | Location | Tests | What it covers |
|---|---|---|---|---|
| Unit | Vitest | `tests/unit/` | 33 | `api/database.ts` and `api/validation.ts` called directly: id format, lookups, updates, every validation rule and message. No server or browser. |
| API | Playwright `request` | `tests/api/*.api.spec.ts` | 57 | Every endpoint over HTTP: status codes, the `{ success, data, error, message }` envelope, validation, auth, and that `swagger.json` lists exactly the implemented routes. |
| UI | Playwright + Chromium | `tests/ui/` | 41 | Menu, cart, placing orders, order management, theme, toasts, and mocked API and asset failures. Includes 3 accessibility scans with axe-core. |
| End-to-end | Playwright | `tests/e2e/` | 3 | Whole journeys that cross the UI and the API (place → deliver → look up). |
| Mobile | Playwright, Pixel 5 | `tests/ui/responsive.spec.ts` | 1 | No horizontal scroll, and ordering still works on a phone screen. |
| Security and defects | Playwright | `tests/security/` | 14 | Stored XSS, forged tokens, status rules, input validation; known defects run as `test.fail()`. |
| Smoke | Playwright | `@smoke` tag | 13 | A fast health check across the layers above (`npm run test:smoke`). |
| API collection | Bruno | `bruno/` | 44 requests, 83 tests | The API as plain-text requests for manual and scripted runs; `Known Defects` asserts today's buggy behaviour. |
| API docs | OpenAPI + Swagger UI | `swagger.json` | — | Interactive docs at `/api-docs`, checked against the real routes by the API tests. |
| Specification | Gherkin | `features/` | 38 scenarios | Business rules in plain language, each tagged with the test-plan ID of the test that automates it. Documentation, not a runnable suite. |
| CI | GitHub Actions | `.github/workflows/ci.yml` | — | Runs the type check, unit, Playwright and Bruno layers on every pull request and push to `main`. |

Playwright totals: 118 tests in three projects, `api` (57), `chromium` (60) and `mobile` (1).

## Project structure

```
├── api/                     # The app: Express server, in-memory data, validation
├── model/Model.ts           # Order and menu types (shared with the tests)
├── ui/                      # Vanilla JS front end + Swagger UI page
├── swagger.json             # OpenAPI 3.0 spec served at /api-docs
├── tests/
│   ├── unit/                # Vitest (*.test.ts)
│   ├── api/                 # Playwright API tests (*.api.spec.ts)
│   ├── ui/                  # Playwright UI tests, one file per area
│   ├── e2e/                 # Cross-layer journeys
│   ├── security/            # XSS and business-rule / defect checks
│   ├── smoke.spec.ts
│   └── support/             # Fixtures, page objects, API client, test data
├── bruno/                   # Bruno API collection
├── features/                # Gherkin scenarios
├── .github/workflows/ci.yml # CI pipeline
├── playwright.config.ts     # Projects: api, chromium, mobile
├── vitest.config.ts         # Unit tests only (tests/unit/)
├── TEST_PLAN.md             # Test cases, IDs, defects, file plan
├── CLAUDE.md                # Commands, architecture and coding standards
└── create-from-scratch.md   # Step-by-step guide to building this repo
```

## Setup

**Prerequisites:** Node.js 20 or newer (CI uses Node 24) and Git. There is no build step: `tsx`, Playwright and Vitest run the TypeScript directly.

```bash
git clone https://github.com/ViktorVakareev/pizza-app-playwright-tests.git
cd pizza-app-playwright-tests
npm install                          # app, Playwright, Vitest, axe-core and the Bruno CLI
npx playwright install chromium      # the only browser the suite uses
npm start                            # optional: app on http://localhost:3000, docs on /api-docs
```

You don't need to start the app before running Playwright: `playwright.config.ts` starts it through `webServer`. Locally it **reuses a server that's already running on port 3000**, so restart `npm start` after changing `api/` code, or test on another port with `PORT=3456`.

## Running the tests

| Command | Runs |
|---|---|
| `npm run test:unit` | Vitest unit tests (`npx vitest` for watch mode) |
| `npm run test:e2e` | All Playwright tests, all three projects |
| `npm run test:api` | Playwright `api` project only (no browser) |
| `npm run test:ui` | Playwright `chromium` + `mobile` projects |
| `npm run test:smoke` | Tests tagged `@smoke` |
| `npm run test:security` | Tests tagged `@security` |
| `npm run test:bruno` | Bruno collection (start the app first with `npm start`) |
| `npx playwright test --grep UI-MENU-03` | One case, by its `TEST_PLAN.md` ID |
| `npx playwright test --ui` | Playwright's interactive UI mode |
| `PORT=3456 npx playwright test` | Against a fresh server on another port |
| `npm run report` | Open the last Playwright HTML report |

**Type check** (there is no `tsconfig.json`, so list the files):

```bash
npx tsc --noEmit --strict --types node --target es2022 --module nodenext --moduleResolution nodenext --skipLibCheck --lib es2022,dom <files>
```

## Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every **pull request to `main`**, every **push to `main`**, and on demand (**Run workflow** in the Actions tab). A newer push to the same branch cancels the run already in progress.

| Job | Steps | Artifacts |
|---|---|---|
| Type-check and unit tests | `npm ci` → strict `tsc` over `api/`, `model/` and `tests/` → `npm run test:unit` | — |
| Playwright (`api`, `chromium`, `mobile`) | One parallel job per project: install Chromium (skipped for `api`) → `npx playwright test --project=<name>` | `playwright-report-<project>` (HTML report with traces) |
| Bruno API collection | Start the app in the background → wait for `/api/daily-menu` → `npm run test:bruno` | `bruno-results` (JUnit XML, HTML report, server log) |

What changes when `CI` is set (in `playwright.config.ts`):
- `forbidOnly`: a stray `test.only` fails the run.
- `retries: 2`, with a trace recorded on the first retry.
- `workers: 2`. Tests create their own orders, so they can share one server.
- The app is always started fresh; a running server is never reused.
- Reporters: `github` (failures appear as annotations on the PR), `list` (readable logs) and `html` (uploaded as an artifact).

To see a report, open the run in the **Actions** tab, download the artifact and open `index.html` (or run `npx playwright show-report <folder>`). Artifacts are kept for 14 days. To make the checks block merging, add them as required status checks in a branch protection rule for `main`.

## Conventions

- **Test plan first:** every test title starts with its ID from [TEST_PLAN.md](TEST_PLAN.md) (`UI-ORD-03`, `API-CRT-05`, `UNIT-VAL-01`), so `--grep <ID>` runs one case.
- **Fixtures and page objects:** specs import `test`/`expect` from `tests/support/fixtures.ts`, which provides the page objects (`menu`, `orderForm`, `orderMgmt`, `header`) and a typed REST client (`ordersApi`).
- **Isolation:** the app's data is in memory and shared, so each test creates its own order through the API and never changes the seeded orders.
- **Known defects** are tests of the *correct* behaviour marked `test.fail()` (Playwright) or `it.fails()` (Vitest). They pass while the bug exists and flag it as soon as it's fixed. Bruno, which has no expected-failure mode, asserts the current behaviour instead.
- **No fixed sleeps:** web-first assertions, `page.route` for failures, and the Playwright clock for timers.

The full coding standards are in [CLAUDE.md](CLAUDE.md).

## Known defects

The suite documents 14 suspected or confirmed issues in [TEST_PLAN.md §5](TEST_PLAN.md#5-risks--suspected-defects-to-confirm), among them:

- Stored XSS: order fields are rendered with `innerHTML`.
- A forged, unsigned admin token is accepted.
- No status transition rules (a DELIVERED order can go back to RECEIVED).
- Item names aren't checked against the menu; quantities can be fractional or huge.
- A request without a JSON body, a `null` order item, or a `null` token causes a 500.
- Order ids can collide when two orders are created in the same millisecond.
- Low heading contrast in the light theme, and keyboard focus lost after re-render.

## Editor and AI tooling

- **VS Code:** the Playwright extension (`ms-playwright.playwright`) and the Vitest extension (`vitest.explorer`) show both suites in the Testing view. The Playwright extension enables only the first project (`api`) by default: tick `chromium` and `mobile` under **Playwright → Projects** to see the UI tests.
- **Claude Code:** [CLAUDE.md](CLAUDE.md) gives the agent the commands, architecture and coding standards. `.claude/skills/playwright-cli/` is the Playwright CLI skill, which lets the agent drive a browser from the command line. `npx playwright init-agents --loop=claude` adds the Playwright planner, generator and healer agents (see the guide).

## The app under test

A small pizza-ordering app: an Express API (`api/server.ts`) that also serves a vanilla JS front end from `ui/`, with data kept in memory (5 menu items, seeded orders `order-001` to `order-003`). Data resets when the server restarts.

Every response has the shape `{ success, data?, error?, message }`. Full request and response details, with examples, are in the Swagger UI at http://localhost:3000/api-docs.

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/daily-menu` | The 5 menu items |
| POST | `/api/orders` | Create an order: `{ "sender": "...", "contents": [{ "name": "...", "quantity": 1 }] }`. Status starts as `RECEIVED`. |
| GET | `/api/orders/:id` | One order |
| PUT | `/api/orders/:id` | Update `sender`, `status` and/or `contents` (all optional) |
| GET | `/api/protected` | Demo auth: needs the exact hardcoded bearer token |
| GET | `/api/admin` | Demo auth: base64-decodes the bearer token and checks `role: "admin"` |

Order statuses: `RECEIVED` → `DELIVERING` → `DELIVERED`, or `RECEIVED` → `CANCELED`. Validation errors answer `400` with `error: "Bad request"` and a specific `message`; an unknown id answers `404`.

```bash
# Get the menu
curl http://localhost:3000/api/daily-menu

# Create an order (note the field is "sender", not "name")
curl -X POST http://localhost:3000/api/orders \
  -H "Content-Type: application/json" \
  -d '{"sender": "Test Customer", "contents": [{"name": "Margherita Pizza", "quantity": 1}]}'

# Move your order to DELIVERING (use the id returned above)
curl -X PUT http://localhost:3000/api/orders/<order-id> \
  -H "Content-Type: application/json" \
  -d '{"status": "DELIVERING"}'
```

`requests.http` has ready-made requests, including the demo tokens.

## Further reading

| Document | For |
|---|---|
| [TEST_PLAN.md](TEST_PLAN.md) | All test cases with IDs and priorities, the defects, and the file plan |
| [CLAUDE.md](CLAUDE.md) | Commands, architecture notes and coding standards |
| [create-from-scratch.md](create-from-scratch.md) | How this repo was built, step by step, from `npm init playwright` to CI |
| [features/](features/) | Gherkin scenarios for presentations and non-technical readers |
