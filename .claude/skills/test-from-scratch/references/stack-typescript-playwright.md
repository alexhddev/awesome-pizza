# Stack: TypeScript + Playwright Test

The original project's stack. Follow it closely.

## §1 Prerequisites

- Node.js 20+ and npm (`node -v`, `npm -v`), Git.
- Optional: VS Code with the Playwright extension (`ms-playwright.playwright`). Note for the user: it enables only the **first** config project by default; tick the others under Testing -> Playwright -> Projects.

## §2 Create the project

In the project root (the app repo, or a new folder with `npm init -y` first):

```bash
npm init playwright@latest -- --quiet --lang=ts --browser=chromium
```

`--install-deps=false` is NOT a valid option. This adds `@playwright/test`, downloads Chromium, creates `playwright.config.ts` and `tests/example.spec.ts`, and adds `test-results/`, `playwright-report/`, `blob-report/`, `playwright/.cache/` to `.gitignore`.

No `tsconfig.json` is needed; Playwright transpiles TypeScript itself.

## §3 Point at the app

`playwright.config.ts`:

```ts
const PORT = process.env.PORT || '3000';
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list'], ['html', { open: 'never' }]] : 'html',
  use: { baseURL: BASE_URL, trace: 'on-first-retry' },
  // Only when the app's source is available:
  webServer: {
    command: 'npm run start',        // the app's start command
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
  },
});
```

The app must read `PORT` for `PORT=3456 npx playwright test` to start a fresh server on another port. For a URL-only app, drop `webServer` and set `BASE_URL`.

Script: `npm pkg set scripts.test:e2e="playwright test"`.

## §4 Smoke test

Delete `tests/example.spec.ts`. `tests/smoke.spec.ts`:

```ts
import { test, expect } from '@playwright/test';   // switch to './support/fixtures' once it exists

test('home page loads', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(/<App title>/);
});

test('API responds', { tag: '@smoke' }, async ({ request }) => {
  const response = await request.get('/api/<some-get-endpoint>');
  expect(response.ok()).toBeTruthy();
});
```

Run: `npx playwright test --reporter=list`.

## §5 Layout and naming

```
tests/
├── api/        *.api.spec.ts      request fixture only, no browser
├── ui/         one *.spec.ts per UI area
├── e2e/        journeys that cross UI and API
├── security/   XSS, auth, business-rule defect checks
├── smoke.spec.ts
└── support/
    ├── fixtures.ts                 test.extend with page objects + API client
    ├── api/<entity>-client.ts      typed REST client
    ├── pages/*.section.ts | *.component.ts
    └── data/constants.ts, builders.ts, types.ts
```

Test titles start with the plan ID: `test('UI-MENU-03 images load', ...)`. Tags go in the options object (`{ tag: '@smoke' }`), not the title.

## §6 Support layer

**Page object** (`support/pages/menu.section.ts`):

```ts
import { expect, type Locator, type Page } from '@playwright/test';

export class MenuSection {
  readonly cards: Locator;

  constructor(private readonly page: Page) {
    this.cards = page.locator('#menu-container .menu-item');   // fall back to CSS only without an accessible handle
  }

  card(name: string): Locator {
    return this.cards.filter({ has: this.page.getByRole('heading', { name, exact: true }) });
  }

  async increase(name: string, times = 1): Promise<void> {
    for (let i = 0; i < times; i++) await this.card(name).getByRole('button', { name: '+' }).click();
  }

  /** Reusable wait helper: the only kind of assertion allowed in page objects. */
  async expectImagesLoaded(): Promise<void> {
    const images = this.page.locator('#menu-container img');
    for (const img of await images.all()) {
      await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    }
  }
}
```

**API client** (`support/api/orders-client.ts`): methods return the raw `APIResponse` so tests can check status codes; setup helpers return parsed entities.

```ts
import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';

export class OrdersApi {
  constructor(private readonly request: APIRequestContext) {}

  createOrder(body: unknown): Promise<APIResponse> {
    return this.request.post('/api/orders', { data: body });
  }

  async seedOrder(overrides: Partial<NewOrder> = {}): Promise<Order> {
    const response = await this.createOrder(buildOrder(overrides));
    expect(response.status(), await response.text()).toBe(201);
    return ((await response.json()) as ApiBody<Order>).data;
  }
}
```

**Fixtures** (`support/fixtures.ts`); every spec imports `test`/`expect` from here:

```ts
import { test as base } from '@playwright/test';

type Fixtures = { menu: MenuSection; header: HeaderComponent; ordersApi: OrdersApi };

export const test = base.extend<Fixtures>({
  menu: async ({ page }, use) => { await use(new MenuSection(page)); },
  header: async ({ page }, use) => { await use(new HeaderComponent(page)); },
  ordersApi: async ({ request }, use) => { await use(new OrdersApi(request)); },
});
export { expect } from '@playwright/test';
```

**Data:** `types.ts` (re-export the app's model types when in the same repo, plus `ApiBody<T>`), `constants.ts` (`UPPER_SNAKE` tables with `as const`: names, statuses, seed IDs, routes, UI/API messages, durations), `builders.ts` (`uniqueSender()`, `buildOrder(overrides)`, `makeToken(payload)`).

## §7 Techniques

| Need | How |
|---|---|
| Locators | `getByRole`, `getByLabel`, `getByText`; scope a card by its heading; CSS/ID only as fallback |
| Assertions | Web-first `await expect(locator).toHaveText(...)`; `expect.poll` for DOM properties |
| Many similar checks | `expect.soft` inside a loop |
| Case variations | Typed array of cases + `for` loop generating `test(...)` |
| Mock API/asset failure | `page.route('**/api/x', r => r.fulfill({ status: 400, json }))`, `r.abort('failed')`; a non-JSON 502 page too |
| Check a request payload | `const req = page.waitForRequest(...); ...; (await req).postDataJSON()` |
| Capture the page's own data | `page.waitForResponse(r => r.url().endsWith('/api/x'))` before `goto` |
| Timers | `await page.clock.install({ time })`, `goto`, `await page.clock.pauseAt(...)`, trigger, `page.clock.runFor(ms)` |
| Keyboard-only flow | helper that presses Tab until a locator is focused |
| Mobile | config project with `devices['Pixel 5']`, testMatch the responsive spec only |
| Accessibility | `npm i -D @axe-core/playwright`; `new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa']).analyze()`; fail on `serious`/`critical` only; wait for animations first |
| Tags | `test('ID ...', { tag: '@smoke' }, ...)`; run with `--grep @smoke` |
| Known defect | `test.fail(true, 'Known defect TEST_PLAN §5.x: ...')` as the first line; conditional: `test.fail(theme === 'light', ...)` |

Projects:

```ts
projects: [
  { name: 'api', testMatch: /.*\.api\.spec\.ts/ },
  { name: 'chromium', testIgnore: [/.*\.api\.spec\.ts/, /responsive\.spec\.ts/], use: { ...devices['Desktop Chrome'] } },
  { name: 'mobile', testMatch: /responsive\.spec\.ts/, use: { ...devices['Pixel 5'] } },
],
```

## §8 Running tests

```bash
npm pkg set scripts.test:api="playwright test --project=api" \
  scripts.test:ui="playwright test --project=chromium --project=mobile" \
  scripts.test:smoke="playwright test --grep @smoke" \
  scripts.test:security="playwright test --grep @security" \
  scripts.report="playwright show-report"

npx playwright test tests/ui/menu.spec.ts --repeat-each=3   # flakiness check for one file
npx playwright test --reporter=line --repeat-each=3         # whole suite x3
npx playwright test --grep UI-MENU-03                       # one case by ID
npx playwright test --ui                                    # interactive
```

## §9 Static check

No tsconfig, so pass options on the command line (add `--types node`, or Node globals fail):

```bash
npx tsc --noEmit --strict --types node --target es2022 --module nodenext \
  --moduleResolution nodenext --skipLibCheck --lib es2022,dom $(git ls-files 'tests/*.ts') playwright.config.ts
```

Requires `typescript` and `@types/node` as dev dependencies.

## §10 Verify expected failures

```bash
mkdir -p tests/zz-verify
for f in tests/security/*.spec.ts tests/ui/accessibility.spec.ts; do   # every file using test.fail
  sed 's/test\.fail(/((..._a: unknown[]) => {})(/' "$f" > "tests/zz-verify/$(basename "$f")"
done
npx playwright test tests/zz-verify --project=chromium --reporter=list
rm -rf tests/zz-verify
```

Fix relative imports in the copies if they break (same depth as the originals helps). Each should fail on the intended assertion (e.g. `Expected: 400, Received: 200`).

## §11 Coding standards (for CLAUDE.md)

- 2-space indentation in tests and config (match the app's own style for app code); single quotes; semicolons; trailing commas in multi-line literals.
- Strict type-check must pass: no implicit `any`; type JSON bodies (`(await res.json()) as ApiBody<Order>`).
- PascalCase types/classes; camelCase functions/variables; `UPPER_SNAKE` + `as const` for constant tables; keep the app's existing type names.
- File names kebab-case with role suffix: `*.spec.ts`, `*.api.spec.ts`, `*.section.ts`, `*.component.ts`, `*.test.ts` (unit).
- Page objects: `private readonly page: Page`, `readonly` locators, methods with explicit return types; assertions in specs, except `expect...` wait helpers.
- Accessible locators first; `expect.soft` for lists; case tables + loops; comments explain why.

## §12 CI specifics

- Node: `actions/setup-node` with `cache: npm`, then `npm ci`.
- Browsers: `npx playwright install --with-deps chromium` (skip for an API-only project).
- One job per project via a matrix (`--project=${{ matrix.project }}`), `fail-fast: false`.
- Report: upload `playwright-report/` with `if: ${{ !cancelled() }}`.
- `webServer` starts the app; on CI it never reuses a server.
- Rehearse: `CI=true PORT=3456 npx playwright test` and `npm ci --dry-run`.

## §13 Runnable Gherkin

`npm i -D playwright-bdd`; configure `defineBddConfig({ features: 'features/*.feature', steps: 'features/steps/*.ts' })` as a separate project's `testDir`; step definitions use `createBdd(test)` with the existing fixtures so they reuse the page objects and API client. Run `npx bddgen && npx playwright test --project=bdd`. Check the current playwright-bdd README for exact config names before writing.

## §14 Stack pitfalls

See pitfalls.md "Tooling". Also: `page.clock.install()` must run before `goto`; `test.fail()` must be called inside the test (first line); `devices[...]` entries include a user agent and `isMobile`.
