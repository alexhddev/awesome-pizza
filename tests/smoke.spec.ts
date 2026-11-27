import { test, expect } from './support/fixtures';
import { APP_TITLE } from './support/data/constants';

// Quick health check: the app is up and serves both the UI and the API.
test.describe('Smoke', { tag: '@smoke' }, () => {
  test('home page loads', async ({ page, header }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(APP_TITLE);
    await expect(header.title).toBeVisible();
  });

  test('daily menu API responds', async ({ ordersApi }) => {
    const response = await ordersApi.getMenu();

    expect(response.ok()).toBeTruthy();
  });
});
