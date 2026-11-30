# Awesome Pizza: Test Plan

**System under test:** Awesome Pizza web app and REST API, at `http://localhost:3000`
**Tooling:** Playwright Test (TypeScript). `page` is used for UI tests and `request` for API tests.
**Status:** Implemented. Every case in §4 and every defect in §5 has a test (see §9.2). Known defects are marked `test.fail()`.

---

## 1. What the application does

A single-page pizza ordering app (`ui/`) served by an Express API (`api/server.ts`). All data is held in memory and resets when the server restarts.

### 1.1 UI features (one page, three sections)

| Area | Behaviour |
|---|---|
| **Header** | Title "🍕 Awesome Pizza" and a theme toggle (🌙/☀️). Switches light/dark mode and saves the choice in `localStorage` under `theme`. |
| **Today's Menu** | Loads 5 pizzas from `GET /api/daily-menu`. Each card shows an image (with an SVG placeholder if the image fails to load), the name, the description, and a − / count / + quantity selector. |
| **Your Order** | "Your Name" input, a cart listing each item with "Quantity: N" and a **Remove** button, and a "Total Items" count. **Place Order** is disabled until the cart has at least one item *and* the name is not blank. A successful order shows a toast, clears the cart and the name, fills in the Order ID, and shows the order details. |
| **Order Management** | Order ID input (Enter key or **Look Up Order**). Shows the ID, customer, a status badge, and the items. Action buttons depend on status: RECEIVED → *Mark as Delivering* / *Cancel Order*; DELIVERING → *Mark as Delivered*; DELIVERED/CANCELED → no actions. |
| **Notifications** | Toast with a `success` or `error` class, hidden automatically after 3 seconds. |

### 1.2 API endpoints

| Method & path | Purpose | Responses |
|---|---|---|
| `GET /api/daily-menu` | List the menu (5 items) | 200 |
| `GET /api/orders/:id` | Get one order | 200, 404 |
| `POST /api/orders` | Create an order `{sender, contents[{name, quantity}]}`; status is set to `RECEIVED` | 201, 400 |
| `PUT /api/orders/:id` | Partial update of `sender`, `status` or `contents` | 200, 400, 404 |
| `GET /api/protected` | Requires `Authorization: Bearer eyJyb2xlIjoiYWRtaW4ifQ==` | 200, 401 |
| `GET /api/admin` | Base64-decodes the bearer token and checks `role === "admin"` | 200, 401, 403 |
| `GET /api-docs` | Swagger UI for the API (spec at `/api-docs/swagger.json`, source `swagger.json`) | 200 |

Every response has the shape `{ success, data?, error?, message }`.
Seeded orders: `order-001` (RECEIVED), `order-002` (DELIVERING), `order-003` (DELIVERED).

---

## 2. Scope

**In scope:** unit tests for the server-side data and validation helpers, UI end-to-end flows, REST API functional and negative tests, auth endpoints, UI/API consistency, basic accessibility, responsive layout, theme persistence, and selected security checks.

**Out of scope (for now):** load/performance testing, cross-browser beyond Chromium (Firefox and WebKit can be enabled later in `playwright.config.ts`), visual pixel-diff baselines, and persistence (the app has no database).

---

## 3. Approach & conventions

- **Test isolation:** data is shared in memory and the seeded orders can be changed by any test, so **each test should create its own order through the API** and not depend on `order-001`–`003`, except in read-only checks. Never update the seeded orders.
- **Layering:** check business rules mainly at the API level, which is fast and stable. UI tests should cover user journeys and UI-only logic such as the button-enabled rule, cart maths, status-based actions, and the theme.
- **Locators:** prefer role/label locators (`getByRole('button', { name: 'Place Order' })`, `getByLabel('Your Name:')`). Menu cards have no test IDs, so scope by card heading. Consider asking for `data-testid` attributes on menu cards and cart rows.
- **Fixtures (proposed):** an `api` fixture with helpers such as `createOrder()` and `setStatus()`, and a page object per section (`MenuSection`, `OrderForm`, `OrderManagement`).
- **File layout:** see [§9 File plan](#9-file-plan).
- **Tags:** `@smoke` (runs on every commit), `@regression`, `@security`.

---

## 4. Test cases

Priority: **P1** = critical path / smoke, **P2** = important, **P3** = edge case / nice to have.

### 4.1 API — Daily menu

| ID | Case | Expected | Pri |
|---|---|---|---|
| API-MENU-01 | GET `/api/daily-menu` | 200, `success: true`, `data` has 5 items | P1 |
| API-MENU-02 | Schema of each item | Non-empty strings `name`, `description` and `imageUrl` | P2 |
| API-MENU-03 | Each `imageUrl` resolves | Static asset returns 200 with an image content type | P2 |

### 4.1a API — Docs

| ID | Case | Expected | Pri |
|---|---|---|---|
| API-DOCS-01 | GET `/api-docs` | 200 HTML page that loads `/api-docs/swagger.json` | P3 |
| API-DOCS-02 | GET `/api-docs/swagger.json` | 200, OpenAPI 3.0.x, documents exactly the 6 API operations | P3 |

### 4.2 API — Create order (`POST /api/orders`)

| ID | Case | Expected | Pri |
|---|---|---|---|
| API-CRT-01 | Valid order, one item | 201, `status: RECEIVED`, `id` matches `^order-\d+-\d+$`, body echoes the input | P1 |
| API-CRT-02 | Valid order, several items | 201, contents preserved in order | P1 |
| API-CRT-03 | Created order can be fetched | Later GET by id returns the same order | P1 |
| API-CRT-04 | Sender has surrounding whitespace | Stored trimmed | P2 |
| API-CRT-05 | Missing / empty / whitespace-only / non-string `sender` | 400, message "Order sender is required…" | P1 |
| API-CRT-06 | Missing / non-array / empty `contents` | 400, "Order contents are required…" | P1 |
| API-CRT-07 | Item missing `name`, or blank name | 400, "Each order item must have a valid name" | P2 |
| API-CRT-08 | Quantity `0`, `-1`, `"2"` (string), or missing | 400, "…valid quantity (positive number)" | P2 |
| API-CRT-09 | Client sends `status: "DELIVERED"` or its own `id` | Ignored: status is `RECEIVED` and a server-generated id is used | P2 |
| API-CRT-10 | Malformed JSON body | 400 error (record the actual behaviour; Express default HTML?) | P3 |
| API-CRT-11 | Two orders created quickly one after another | Different ids | P3 |

### 4.3 API — Get order (`GET /api/orders/:id`)

| ID | Case | Expected | Pri |
|---|---|---|---|
| API-GET-01 | Existing seeded id (`order-003`) | 200 with the full order | P1 |
| API-GET-02 | Unknown id | 404, message contains the id | P1 |
| API-GET-03 | Id with special / URL-encoded characters | 404, no server error | P3 |

### 4.4 API — Update order (`PUT /api/orders/:id`)

| ID | Case | Expected | Pri |
|---|---|---|---|
| API-UPD-01 | Update status through each valid value | 200 and the status changes | P1 |
| API-UPD-02 | Update only `sender` / only `contents` | 200, other fields unchanged | P2 |
| API-UPD-03 | Full update (sender + status + contents) | 200 with all fields updated | P2 |
| API-UPD-04 | Invalid status (`"INVALID"`, lowercase `"delivered"`) | 400, lists the valid statuses | P1 |
| API-UPD-05 | Blank sender / empty contents / invalid item | 400 with matching message | P2 |
| API-UPD-06 | Unknown id | 404 | P1 |
| API-UPD-07 | Empty body `{}` | 200 with the order unchanged (document as current behaviour) | P3 |
| API-UPD-08 | Body includes `id` | Id cannot be changed (verify; `id` is not in the allowed fields) | P2 |

### 4.5 API — Auth

| ID | Case | Expected | Pri |
|---|---|---|---|
| API-AUTH-01 | `/api/protected` with the valid token | 200 | P1 |
| API-AUTH-02 | `/api/protected` with no header / wrong token / no `Bearer ` prefix / lowercase `bearer` | 401 | P1 |
| API-AUTH-03 | `/api/admin` with an admin token | 200 "Welcome, admin!" | P1 |
| API-AUTH-04 | `/api/admin` with `{"role":"user"}` token | 403 | P1 |
| API-AUTH-05 | `/api/admin` with no token | 401 "Token required" | P1 |
| API-AUTH-06 | `/api/admin` with a token that is not JSON once decoded | 401 "Invalid token format" | P2 |
| API-AUTH-07 | `/api/admin` with a token decoding to `null` (`bnVsbA==`) or `[]` | `null` should be 401; **confirmed 500** with stack trace (`payload.role` read on null). `[]` gives 403 (accepted current behaviour) | P2 |
| API-AUTH-08 | CORS preflight `OPTIONS` on any API route | 200 with `Access-Control-Allow-*` headers | P3 |

### 4.6 UI — Menu & page load

| ID | Case | Expected | Pri |
|---|---|---|---|
| UI-MENU-01 | Page loads | Title "Awesome Pizza - Order Online", h1 visible, no console errors | P1 |
| UI-MENU-02 | Menu renders | 5 cards whose names and descriptions match the API | P1 |
| UI-MENU-03 | Images load | Every `<img>` has `naturalWidth > 0` and matching alt text | P2 |
| UI-MENU-04 | Broken image (block a route) | Placeholder SVG shown | P3 |
| UI-MENU-05 | Menu API fails (mock with `page.route`): `success:false` JSON, non-JSON 5xx body, network abort | Visible error toast "Failed to load menu" (first case) / "Error loading menu" (other two); no cards rendered | P2 |

### 4.7 UI — Cart

| ID | Case | Expected | Pri |
|---|---|---|---|
| UI-CART-01 | Initial state | "Your cart is empty", Total Items 0, Place Order disabled | P1 |
| UI-CART-02 | Click + on one pizza | Card count 1, cart row "Quantity: 1", total 1 | P1 |
| UI-CART-03 | + several times on several pizzas | Each card count and the total add up | P1 |
| UI-CART-04 | − brings the count to 0 | Row removed from the cart | P2 |
| UI-CART-05 | − at 0 | Stays 0 and nothing is added to the cart | P2 |
| UI-CART-06 | **Remove** button | Row removed, card count reset to 0, total updated | P2 |
| UI-CART-07 | Removing the last item | Empty-cart message is back and the button is disabled | P2 |

### 4.8 UI — Place order

| ID | Case | Expected | Pri |
|---|---|---|---|
| UI-ORD-01 | Button-enabled rule (truth table: items × name) | Enabled only with items AND a non-blank name | P1 |
| UI-ORD-02 | Whitespace-only name | Button stays disabled | P2 |
| UI-ORD-03 | **Happy path** | Toast "Order placed successfully! Order ID: …"; cart and name cleared; Order ID filled in; details show customer, RECEIVED and the items | P1 |
| UI-ORD-04 | Request payload | Use `waitForRequest` to check the POST body matches the cart | P2 |
| UI-ORD-05 | API returns 400 (mocked) | Error toast "Failed to place order: …", cart kept | P2 |
| UI-ORD-06 | Network failure (mocked abort) | "Error placing order" toast | P3 |
| UI-ORD-07 | Name with surrounding spaces | Shown trimmed in the order details | P3 |

### 4.9 UI — Order management

| ID | Case | Expected | Pri |
|---|---|---|---|
| UI-MGT-01 | Look up an existing order (button) | Details shown with "Order found" toast | P1 |
| UI-MGT-02 | Look up with the **Enter** key | Same as above | P2 |
| UI-MGT-03 | Look up with empty input | "Please enter an order ID" toast | P2 |
| UI-MGT-04 | Look up an unknown id | Error toast "Order not found: …", details panel hidden | P1 |
| UI-MGT-05 | RECEIVED order | Shows *Mark as Delivering* and *Cancel Order* | P1 |
| UI-MGT-06 | RECEIVED → *Mark as Delivering* | Badge DELIVERING, only *Mark as Delivered* shown, success toast | P1 |
| UI-MGT-07 | DELIVERING → *Mark as Delivered* | Badge DELIVERED, no action buttons | P1 |
| UI-MGT-08 | RECEIVED → *Cancel Order* | Badge CANCELED, no action buttons | P1 |
| UI-MGT-09 | Status badge styling | Class `status-<status>` applied | P3 |
| UI-MGT-10 | Status change persists | Looking up the order again shows the new status | P2 |

### 4.10 UI — Theme, notifications, layout, accessibility

| ID | Case | Expected | Pri |
|---|---|---|---|
| UI-THM-01 | Toggle to dark | `html[data-theme=dark]`, icon ☀️ | P2 |
| UI-THM-02 | Reload after choosing dark | Dark mode kept (from `localStorage`) | P2 |
| UI-THM-03 | Toggle back to light | Attribute removed, icon 🌙, `localStorage.theme = light` | P3 |
| UI-NTF-01 | Toast auto-hides | `show` class removed after about 3 seconds (use the Playwright clock, not sleeps) | P3 |
| UI-RSP-01 | Mobile viewport (Pixel 5 / iPhone 12) | No horizontal scroll; ordering flow still works | P2 |
| UI-A11Y-01 | Axe scan (`@axe-core/playwright`), light and dark | No serious or critical violations | P2 |
| UI-A11Y-02 | Keyboard only | Can add items, type a name and place an order using Tab/Enter | P3 |

### 4.11 End-to-end journeys

| ID | Journey | Pri |
|---|---|---|
| E2E-01 | Open app → add 2 pizzas → enter name → place order → mark Delivering → mark Delivered → reload → look up the order → DELIVERED | P1 |
| E2E-02 | Place order in the UI → check it through the API with `GET /api/orders/:id` | P1 |
| E2E-03 | Create an order through the API → look it up in the UI → cancel it → API shows CANCELED | P2 |

### 4.12 Unit — data and validation helpers (Vitest)

These run in milliseconds with no server or browser. Validation lives in `api/validation.ts` (moved out of the route handlers unchanged), so every rule can be checked from a table of cases; the API tests in §4.2–4.4 still check the wiring.

| ID | Case | Expected | Pri |
|---|---|---|---|
| UNIT-DB-01…03 | `generateOrderId()` | `order-<Date.now()>-<0…999>`; exact output with `Date.now`/`Math.random` stubbed | P2 |
| UNIT-DB-04…05 | `findOrderById()` | Seeded order returned; unknown, wrong-case and partial ids → `undefined` | P2 |
| UNIT-DB-06…10 | `updateOrderById()` | Merges only the given fields; unknown id → `null` and nothing changes; other orders untouched | P1 |
| UNIT-DB-11…13 | `addOrder()` | Assigns an id, appends and is findable; input not mutated; each test starts from the seeded data | P2 |
| UNIT-VAL-01…06 | `validateNewOrder()` (POST) | Trims sender, drops `status`/`id` from the body; each invalid sender, contents and item → its exact message; first problem wins | P1 |
| UNIT-VAL-07…14 | `validateOrderUpdate()` (PUT) | Returns only the fields sent; all 4 statuses accepted, anything else (incl. wrong case) rejected; `id` cannot be changed; first problem wins | P1 |

---

## 5. Risks & suspected defects to confirm

These came from reading the code and exploring the app. Write tests that **document the current behaviour** and record bugs where it is wrong:

1. **Stored XSS.** `sender` and item `name` are inserted with `innerHTML` in `displayOrderDetails`, and the API accepts any item name. An order created through the API with `sender: "<img src=x onerror=alert(1)>"` would run that script when someone looks the order up in the UI. *(security, high)*
2. **Forgeable admin token.** `/api/admin` trusts an unsigned base64 payload, so anyone can build an admin token. *(security, high; by design for a demo, but document it)*
3. **No status transition rules.** The API allows DELIVERED → RECEIVED, CANCELED → DELIVERING, and so on. The UI only offers forward moves.
4. **Item names not checked against the menu.** `POST` accepts `"Sushi"`. Quantities can be fractions (`1.5`) and have no upper limit.
5. **`null` token on `/api/admin`.** A token that decodes to `null` causes a 500 instead of a 401 (API-AUTH-07). The 500 page is Express's default HTML and **leaks a stack trace with server file paths**.
6. **Order ID not URL-encoded** in UI lookups. An ID containing `/`, `?` or `#` hits the wrong route.
7. **Apostrophes in menu item names** would break the inline `onclick='…'` handlers. Not a problem with the current menu data, but the code is fragile.
8. **Shared in-memory state.** Parallel tests that change the seeded orders will be flaky (see the isolation rule in §3).
9. **README is out of date.** It mentions `npm run dev` and `npm run build`, which do not exist.
10. **Low contrast in light theme.** Section headings use `--accent` `#ff6b35` on white: 2.84:1, below the WCAG AA 3:1 minimum for large text (UI-A11Y-01 light). Dark theme passes.
11. **Keyboard focus is lost after + / − / Remove.** The menu and cart are re-rendered with `innerHTML`, so focus jumps back to the page start after every click. Ordering by keyboard still works (UI-A11Y-02) but is tedious.

12. **POST without a JSON body → 500.** If the body is missing or the `Content-Type` is not JSON, `req.body` is `undefined`, destructuring it throws, and the API answers 500 "Failed to create order" instead of a 400 validation error. Found when a REST client sent Create Order without the JSON header.
13. **`null` order item → 500.** `contents: [null]` (POST or PUT) makes the item check throw, and the API answers 500 instead of 400 "Each order item must have a valid name". Found by the unit tests.
14. **Order ids can collide.** `generateOrderId()` is `order-<milliseconds>-<0…999>`, so two orders created in the same millisecond share an id 1 time in 1000, and `findOrderById` then returns the older one. Found by the unit tests.

Status: items 1–7, 10 and 12 are confirmed by Playwright tests marked `test.fail()`; items 4, 12, 13 and 14 by unit tests marked `it.fails()`. Items 8, 9 and 11 are notes, not tests.

---

## 6. Environment & execution

- Start the app: `npm start`. `playwright.config.ts` starts it automatically through `webServer` and reuses a running server outside CI.
- Run all tests: `npm run test:e2e`. Smoke only: `npx playwright test --grep @smoke`. Unit tests: `npm run test:unit` (Vitest, no server needed).
- Reports: HTML report in `playwright-report/`, with traces on first retry.
- Manual / exploratory API testing: the Bruno collection in `bruno/` (open the folder in Bruno, or run `npm run test:bruno` with the app running). It covers the API cases from §4.1–4.5 and records the §5 API defects as current behaviour.
- CI (implemented): `.github/workflows/ci.yml` runs on pull requests and pushes to `main`. A strict type check and the unit tests run first, then one Playwright job per project (`api`, `chromium`, `mobile`) and the Bruno collection, in parallel. HTML reports and Bruno results are uploaded as artifacts.

## 7. Entry / exit criteria

- **Entry:** the app starts and `GET /api/daily-menu` returns 200.
- **Exit for a release:** all P1 tests pass, P2 pass rate ≥ 95% with known failures linked to bugs, no open high-severity security defects without a decision recorded.

## 8. Suggested implementation order

1. Fixtures and page objects, plus API helpers
2. API P1 tests (menu, create, get, update, auth)
3. UI P1 tests: cart, place order, order management, E2E-01/02
4. P2 tests: negative cases, mocked failures, theme, accessibility, mobile
5. Security and defect-confirmation tests (§5)
6. CI workflow (done: `.github/workflows/ci.yml`)

---

## 9. File plan

### 9.1 Folder structure

```
pizza-app-playwright-tests/
├── playwright.config.ts            # projects: api, chromium, mobile (see 9.4)
├── TEST_PLAN.md
└── tests/
    ├── api/                        # API tests: `request` fixture only, no browser
    │   ├── menu.api.spec.ts
    │   ├── docs.api.spec.ts
    │   ├── orders-create.api.spec.ts
    │   ├── orders-read.api.spec.ts
    │   ├── orders-update.api.spec.ts
    │   └── auth.api.spec.ts
    ├── ui/                         # One file per UI area
    │   ├── menu.spec.ts
    │   ├── cart.spec.ts
    │   ├── place-order.spec.ts
    │   ├── order-management.spec.ts
    │   ├── theme.spec.ts
    │   ├── notifications.spec.ts
    │   ├── responsive.spec.ts
    │   └── accessibility.spec.ts
    ├── e2e/                        # Journeys that cross UI and API
    │   └── order-lifecycle.spec.ts
    ├── security/                   # §5 risks: checks that confirm the suspected defects
    │   ├── xss.spec.ts
    │   └── business-rules.spec.ts
    ├── smoke.spec.ts               # Existing; tag @smoke, keep as the quick health check
    ├── unit/                       # Vitest, not Playwright: *.test.ts, no server or browser
    │   ├── database.test.ts        # api/database.ts helpers
    │   └── validation.test.ts      # api/validation.ts (POST/PUT body rules)
    └── support/                    # Shared code, not tests
        ├── fixtures.ts             # Extended `test` exposing page objects + api client
        ├── api/
        │   └── orders-client.ts    # Typed wrapper for /api/* calls
        ├── pages/
        │   ├── header.component.ts
        │   ├── menu.section.ts
        │   ├── order-form.section.ts
        │   └── order-management.section.ts
        └── data/
            ├── constants.ts        # Statuses, menu names, API error messages, tokens
            ├── types.ts            # Order/menu types, re-exported from model/Model.ts
            └── builders.ts         # buildOrder(), uniqueSender(), makeToken(payload)
```

**Naming:** `*.api.spec.ts` for API tests and `*.spec.ts` for browser tests. Put the test ID from §4 in each test title, e.g. `test('API-CRT-01 creates order with one item @smoke', …)`, so you can run a single case with `--grep API-CRT-01`.

### 9.2 Spec file → test-case mapping

| File | Test IDs (§4) | Tags |
|---|---|---|
| `api/menu.api.spec.ts` | API-MENU-01…03 | `@smoke` on 01 |
| `api/docs.api.spec.ts` | API-DOCS-01…02 | |
| `api/orders-create.api.spec.ts` | API-CRT-01…11 | `@smoke` on 01, 03 |
| `api/orders-read.api.spec.ts` | API-GET-01…03 | `@smoke` on 01 |
| `api/orders-update.api.spec.ts` | API-UPD-01…08 | |
| `api/auth.api.spec.ts` | API-AUTH-01…08 | `@security` on 07 |
| `ui/menu.spec.ts` | UI-MENU-01…05 | `@smoke` on 01, 02 |
| `ui/cart.spec.ts` | UI-CART-01…07 | |
| `ui/place-order.spec.ts` | UI-ORD-01…07 | `@smoke` on 03 |
| `ui/order-management.spec.ts` | UI-MGT-01…10 | |
| `ui/theme.spec.ts` | UI-THM-01…03 | |
| `ui/notifications.spec.ts` | UI-NTF-01 | |
| `ui/responsive.spec.ts` | UI-RSP-01 | runs in the `mobile` project only |
| `ui/accessibility.spec.ts` | UI-A11Y-01…02 | needs `@axe-core/playwright` |
| `e2e/order-lifecycle.spec.ts` | E2E-01…03 | `@smoke` on 01 |
| `security/xss.spec.ts` | §5 item 1 | `@security` |
| `security/business-rules.spec.ts` | §5 items 2–6 | `@security` |
| `smoke.spec.ts` | existing two checks | `@smoke` |
| `unit/database.test.ts` | UNIT-DB-01…13, §5 item 14 | Vitest |
| `unit/validation.test.ts` | UNIT-VAL-01…14, §5 items 4, 12, 13 | Vitest |

**Tests for suspected defects (§5):** write them with the *correct* expected behaviour and mark them `test.fail()` with a link to the bug. The suite stays green, and Playwright flags the test as soon as the bug is fixed.

### 9.3 Support code responsibilities

| File | Responsibility |
|---|---|
| `support/fixtures.ts` | `test.extend` with `menu`, `orderForm`, `orderMgmt`, `header` (page objects) and `ordersApi` (client bound to `request`). Every spec imports `test`/`expect` from here, not from `@playwright/test`. |
| `support/api/orders-client.ts` | `getMenu()`, `getOrder(id)`, `createOrder(body)`, `updateOrder(id, body)`, `getProtected(token?)`, `getAdmin(token?)` return the raw `APIResponse` so tests can check status codes. Setup helpers `seedOrder(overrides?)` and `seedOrderWithStatus(status)` return the created order. |
| `support/pages/menu.section.ts` | `card(name)`, `cardTitles`, `image(name)`, `description(name)`, `quantity(name)`, `increase(name, times?)`, `decrease(name)`, `expectImagesLoaded()` |
| `support/pages/order-form.section.ts` | `nameInput`, `cartRows`, `cartRow(name)`, `cartRowQuantity(name)`, `emptyCartMessage`, `totalItems`, `placeOrderButton`, `fillName()`, `remove(name)`, `placeOrder()` |
| `support/pages/order-management.section.ts` | `lookUp(id, { viaEnter? })`, `details`, `field(label)`, `statusBadge`, `itemRows`, `actionButtons`, `markDelivering()`, `markDelivered()`, `cancel()` |
| `support/pages/header.component.ts` | `toggleTheme()`, `currentTheme()`, plus the notification toast locator |
| `support/data/constants.ts` | `STATUSES`, `MENU_ITEMS`, `ADMIN_TOKEN`, `USER_TOKEN`, expected error messages |
| `support/data/builders.ts` | `uniqueSender()` (timestamp-based, avoids collisions), `buildOrder(overrides)`, `makeToken(payload)` (base64 JSON) |

### 9.4 Config & scripts (implemented)

- `playwright.config.ts` projects:
  - `api`: `testMatch: /.*\.api\.spec\.ts/`, no browser device
  - `chromium`: ignores `*.api.spec.ts`, `responsive.spec.ts` and `tests/unit/`, Desktop Chrome
  - `mobile`: `testMatch: /responsive\.spec\.ts/`, Pixel 5
- `package.json` scripts: `test:api` (`--project=api`), `test:ui` (`--project=chromium --project=mobile`), `test:smoke` (`--grep @smoke`), `test:security` (`--grep @security`), `report` (`playwright show-report`).
- Dev dependency: `@axe-core/playwright` (for accessibility).
- Unit tests: `vitest.config.ts` includes only `tests/unit/**/*.test.ts`; run with `npm run test:unit`.
- CI: `.github/workflows/ci.yml` (see §6). With `CI` set, the config uses 2 workers, 2 retries and `forbidOnly`, always starts a fresh server, and adds the `github` and `list` reporters.
