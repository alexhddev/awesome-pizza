# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose

A small pizza-ordering app (Express API + vanilla JS UI) that this repository uses as the **system under test for a Playwright test suite**. Most work here is writing tests; [TEST_PLAN.md](TEST_PLAN.md) is the source of truth for test cases (IDs like `UI-MENU-01`, `API-CRT-03`), the planned file layout (§9), and suspected app defects (§5).

## Commands

```bash
npm start                                   # run app on http://localhost:3000 (tsx api/server.ts)
                                            # API docs (Swagger UI): http://localhost:3000/api-docs
PORT=3456 npx playwright test               # run against a fresh server on another port
npm run test:e2e                            # all tests, all projects
npm run test:api                            # API project only (no browser)
npm run test:unit                           # Vitest unit tests in tests/unit/ (no server, no browser)
npx vitest                                  # unit tests in watch mode
npm run test:ui                             # browser projects (chromium + mobile)
npm run test:smoke                          # @smoke tag; also test:security for @security
npx playwright test tests/ui/menu.spec.ts   # one file
npx playwright test --grep UI-MENU-03       # one case by test-plan ID
npx playwright test --grep @smoke           # by tag
npx playwright test --ui                    # interactive mode
npm run test:bruno                          # Bruno API collection (needs the app running on :3000)
npm run test:bruno -- --env-var baseUrl=http://localhost:3456   # ...against another port
npm run report                              # open last HTML report
```

- `playwright.config.ts` starts the app through `webServer` and **reuses an already-running server on :3000** outside CI. If a stale server is running old code, stop it before testing.
- There is no build step, no linter and no `tsconfig.json`; Playwright and `tsx` transpile TypeScript directly. To type-check test files:
  `npx tsc --noEmit --strict --types node --target es2022 --module nodenext --moduleResolution nodenext --skipLibCheck --lib es2022,dom <files>`
- Projects in `playwright.config.ts`: `api` runs `*.api.spec.ts`, `mobile` (Pixel 5) runs only `responsive.spec.ts`, and `chromium` runs everything else except `tests/unit/`, which belongs to Vitest (`vitest.config.ts`). Playwright's default pattern also matches `*.test.ts`, so keep that ignore if you move unit tests.
- CI: `.github/workflows/ci.yml` runs on PRs and pushes to `main`. Jobs: strict type check + `test:unit`, one Playwright job per project (`api`, `chromium`, `mobile`), and Bruno against an app started in the background. With `CI` set, `playwright.config.ts` uses 2 workers, 2 retries, `forbidOnly`, never reuses a server, and adds the `github` reporter. Keep the workflow's type-check command in step with the one above.

## App architecture

- `api/server.ts` — the single Express app. Serves `ui/` statically **and** the REST API: `GET /api/daily-menu`, `GET|PUT /api/orders/:id`, `POST /api/orders`, plus auth demo routes `/api/protected` (exact hardcoded bearer token) and `/api/admin` (base64-decodes the bearer token as JSON and checks `role === "admin"`). Tokens are in `requests.http`.
- `api/validation.ts` — `validateNewOrder` (POST) and `validateOrderUpdate` (PUT) return `{ ok: true, value }` or `{ ok: false, message }`; the handlers turn a failure into a 400. Error messages live in `VALIDATION_MESSAGES`. Change validation rules here, not in `server.ts`.
- `swagger.json` — hand-written OpenAPI 3.0 spec, served at `/api-docs/swagger.json` and rendered by `ui/api-docs.html` (Swagger UI from a pinned CDN version) at `/api-docs`. **Update it whenever a route, validation rule or message changes**; `tests/api/docs.api.spec.ts` checks it lists exactly the implemented operations.
- `bruno/` — Bruno API collection (44 requests, 83 tests), run with `@usebruno/cli`. Each folder creates its own orders and keeps their ids in runtime vars (`bru.setVar`); the seeded orders are only read. `Known Defects` asserts *current* buggy behaviour (it fails once a defect is fixed; update it then). The `.bru` files are hand-maintained: keep them in step with route, validation and message changes, alongside `swagger.json`.
- `api/database.ts` — **in-memory** menu (5 pizzas) and orders, seeded with `order-001` (RECEIVED), `order-002` (DELIVERING), `order-003` (DELIVERED). State is shared across all tests in a run and resets only when the server restarts. New IDs: `order-<timestamp>-<rand>`.
- `model/Model.ts` — `menu_entry` and `order` types; status is `RECEIVED | DELIVERING | DELIVERED | CANCELED`.
- `ui/script.js` — renders everything with `innerHTML` templates and inline `onclick` handlers; no framework. Which status buttons appear depends on the order status: RECEIVED → "Mark as Delivering" / "Cancel Order"; DELIVERING → "Mark as Delivered"; DELIVERED and CANCELED → none. Toasts use `#notification` with classes `success|error` plus `show`, which is removed after 3 s.
- Every API response has the shape `{ success, data?, error?, message }`; the UI branches on `success`, not on the HTTP status.

## Test conventions

- Specs import `test`/`expect` from `tests/support/fixtures.ts` (not from `@playwright/test`). Fixtures: page objects `menu`, `orderForm`, `orderMgmt`, `header` (title, theme toggle, `notification` toast) and `ordersApi` (REST client). Add new page objects to `tests/support/pages/` and register them there.
- Order and menu types come from `tests/support/data/types.ts`, which re-exports the app's `model/Model.ts` types. Use `ordersApi.seedOrder()` / `seedOrderWithStatus()` for setup, and `uniqueSender()` / `makeToken()` from `support/data/builders.ts`.
- Shared literals (menu names, UI messages, API paths) live in `tests/support/data/constants.ts`.
- Test titles start with the TEST_PLAN ID; tags go in the `tag` option (`{ tag: '@smoke' }`), not the title.
- Menu cards have no test IDs: find a card by its `h3` heading (`MenuSection.card(name)`).
- **Isolation:** never change the seeded orders; each test that needs an order should create its own through the API.
- `page.clock.install()` alone lets time keep flowing; call `page.clock.pauseAt(...)` before asserting timer-based behaviour, then move time only with `runFor()`.
- The app uses 0.3 s CSS colour transitions. Before measuring colours (axe, screenshots) after a theme toggle, wait until `document.getAnimations()` are no longer running.
- Order-details item rows render as `Name ×N`, with a space after whitespace normalization.
- Use `page.route` to simulate API and asset failures. Use web-first assertions (and `expect.poll` for DOM properties such as image `naturalWidth`); do not use fixed sleeps.
- Tests for the suspected defects in TEST_PLAN §5 should assert the *correct* behaviour and be marked `test.fail()` (Playwright) or `it.fails()` (Vitest).
- Unit tests (`tests/unit/*.test.ts`) import from `vitest` and test `api/` modules directly. `api/database.ts` holds module-level state, so load it fresh per test (`vi.resetModules()` + `vi.importActual`); a plain dynamic `import()` fails the `nodenext` type check. Stub `Date.now`/`Math.random` with `vi.spyOn` (`restoreMocks` undoes them).

## TypeScript coding standards

These follow the existing code. Match the surrounding file when in doubt.

**Formatting (all `.ts`)**
- Indentation: **4 spaces in app code** (`api/`, `model/`); **2 spaces in tests and config** (`tests/`, `playwright.config.ts`). Don't reformat a file to the other style.
- Single quotes; use double quotes only to avoid escaping (`"Today's Menu"`). Always end statements with semicolons. Use trailing commas in multi-line literals and argument lists in test code.
- Git normalizes line endings (autocrlf), so new files can be LF. Don't convert line endings by hand.
- Code must pass the strict type-check command above: no implicit `any`, and type JSON bodies explicitly (`(await res.json()) as { data: MenuEntry[] }`).

**Naming**
- New types, interfaces and classes: `PascalCase` (`MenuEntry`, `MenuSection`). The existing model types `menu_entry` / `order` in `model/Model.ts` are snake_case and imported by the API; don't rename them unless asked.
- Variables and functions: `camelCase`. Module-level constant tables: `UPPER_SNAKE_CASE` with `as const` (`MENU_ITEMS`, `UI_MESSAGES`).
- File names are kebab-case, with a role suffix in tests: `*.spec.ts` (browser), `*.api.spec.ts` (API only), `*.test.ts` (Vitest unit), `*.section.ts` / `*.component.ts` (page objects).

**App code (`api/`)**
- Each route handler wraps its body in `try/catch`, returns early on validation failures with `return res.status(4xx).json(...)`, and always responds with `{ success, data?, error?, message }`. `error` is the short HTTP label (`'Bad request'`, `'Not found'`) and `message` is the human-readable detail.
- Data access goes through the exported arrow-function helpers in `api/database.ts` (`findOrderById`, `addOrder`, `updateOrderById`), not by touching the arrays from `server.ts`.
- Use the `model/Model.ts` types for request and response data (e.g. `Partial<order>` for updates).

**Test code (`tests/`)**
- Page objects are classes that take `private readonly page: Page` in the constructor. Expose locators as `readonly` fields, and actions or queries as methods with explicit return types (`Promise<void>`, `Locator`). Keep assertions in specs; the one exception is reusable wait helpers named `expect…` (e.g. `expectImagesLoaded`).
- Use role, label or heading locators first. Fall back to IDs or classes (`#menu-container .menu-item`) only where the markup has no accessible handle.
- Don't hardcode literals that are already in `support/data/constants.ts`; add new shared literals there.
- Use `expect.soft` when asserting the same thing over a list of items, so one run reports every failure. For case variations, use a typed array of cases plus a `for` loop instead of copy-pasted tests.
- A comment explains *why* (a timing quirk, a deliberate choice), not what the next line does.

## Git

`origin` is the user's fork (`ViktorVakareev/pizza-app-playwright-tests`); `upstream` is the original (`alexhddev/awesome-pizza`). Push to `origin` only.
