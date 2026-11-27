import { test, expect } from '@playwright/test';

test('home page loads', async ({ page }) => {
  await page.goto('/');

  await expect(page).toHaveTitle(/Awesome Pizza/);
  await expect(page.getByRole('heading', { name: /Awesome Pizza/ })).toBeVisible();
});

test('daily menu API responds', async ({ request }) => {
  const response = await request.get('/api/daily-menu');

  expect(response.ok()).toBeTruthy();
});
