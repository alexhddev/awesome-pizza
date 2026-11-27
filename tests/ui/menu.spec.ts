import { Route } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { API_ROUTES, APP_TITLE, MENU_ITEMS, UI_MESSAGES } from '../support/data/constants';

type MenuEntry = { name: string; description: string; imageUrl: string };

const PLACEHOLDER_SRC = /^data:image\/svg\+xml;base64,/;

test.describe('Menu', () => {
  test('UI-MENU-01 page loads without console errors', { tag: '@smoke' }, async ({ page, header, menu }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', (err) => errors.push(err.message));

    await page.goto('/');

    await expect(page).toHaveTitle(APP_TITLE);
    await expect(header.title).toBeVisible();
    await expect(menu.heading).toBeVisible();
    await expect(menu.cards).toHaveCount(MENU_ITEMS.length);
    // Images load after the menu renders; a broken one only logs once it fails.
    await menu.expectImagesLoaded();
    expect(errors, 'console errors on load').toEqual([]);
  });

  test('UI-MENU-02 renders exactly the menu returned by the API', { tag: '@smoke' }, async ({ page, menu }) => {
    // Use the response the page itself received, not a separate request.
    const menuResponse = page.waitForResponse((res) => res.url().endsWith(API_ROUTES.dailyMenu));
    await page.goto('/');
    const response = await menuResponse;
    expect(response.status()).toBe(200);
    const { data: apiMenu } = (await response.json()) as { data: MenuEntry[] };
    expect(apiMenu.length, 'API should return a non-empty menu').toBeGreaterThan(0);

    await expect(menu.cardTitles).toHaveText(apiMenu.map((item) => item.name));
    for (const item of apiMenu) {
      await expect.soft(menu.description(item.name)).toHaveText(item.description);
      await expect.soft(menu.quantity(item.name)).toHaveText('0');
    }
  });

  test('UI-MENU-03 every menu image loads with matching alt text', async ({ page, menu }) => {
    await page.goto('/');
    await expect(menu.cards).toHaveCount(MENU_ITEMS.length);

    for (const name of MENU_ITEMS) {
      const image = menu.image(name);
      await expect.soft(image).toHaveAttribute('alt', name);
      await expect.soft(image, `${name} should not fall back to the placeholder`).not.toHaveAttribute(
        'src',
        PLACEHOLDER_SRC,
      );
    }
    await menu.expectImagesLoaded();
  });

  test('UI-MENU-04 shows a placeholder when an image fails to load', async ({ page, menu }) => {
    await page.route('**/assets/**', (route) => route.abort());

    await page.goto('/');

    await expect(menu.cardTitles).toHaveText([...MENU_ITEMS]);
    for (const name of MENU_ITEMS) {
      const image = menu.image(name);
      await expect.soft(image).toHaveAttribute('src', PLACEHOLDER_SRC);
      await expect.soft(image).toHaveAttribute('alt', name);
      await expect.soft(image).toBeVisible();
    }
    // The placeholder itself must render, otherwise the card shows a broken-image icon.
    await menu.expectImagesLoaded();
  });

  test.describe('UI-MENU-05 menu API failure', () => {
    const failures: { name: string; handler: (route: Route) => Promise<void>; message: string }[] = [
      {
        name: 'API responds with success: false',
        handler: (route) =>
          route.fulfill({
            status: 500,
            json: { success: false, error: 'Internal server error', message: 'Failed to retrieve daily menu' },
          }),
        message: UI_MESSAGES.menuLoadFailed,
      },
      {
        name: 'API responds with a non-JSON error page',
        handler: (route) =>
          route.fulfill({ status: 502, contentType: 'text/html', body: '<h1>502 Bad Gateway</h1>' }),
        message: UI_MESSAGES.menuLoadError,
      },
      {
        name: 'network request fails',
        handler: (route) => route.abort('failed'),
        message: UI_MESSAGES.menuLoadError,
      },
    ];

    for (const { name, handler, message } of failures) {
      test(`${name} → "${message}" toast`, async ({ page, header, menu }) => {
        await page.route(`**${API_ROUTES.dailyMenu}`, handler);

        await page.goto('/');

        await expect(header.notification).toHaveText(message);
        await expect(header.notification).toHaveClass(/\berror\b/);
        await expect(header.notification).toHaveClass(/\bshow\b/);
        await expect(menu.cards).toHaveCount(0);
        await expect(menu.heading).toBeVisible();
      });
    }
  });
});
