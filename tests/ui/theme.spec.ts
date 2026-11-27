import { Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';

const storedTheme = (page: Page) => page.evaluate(() => localStorage.getItem('theme'));

test.describe('Theme', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('UI-THM-01 toggles to dark', async ({ page, header }) => {
    await expect(header.themeToggle).toHaveText('🌙');

    await header.toggleTheme();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(header.themeToggle).toHaveText('☀️');
    expect(await storedTheme(page)).toBe('dark');
  });

  test('UI-THM-02 dark theme survives a reload', async ({ page, header }) => {
    await header.toggleTheme();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.reload();

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(header.themeToggle).toHaveText('☀️');
  });

  test('UI-THM-03 toggles back to light', async ({ page, header }) => {
    await header.toggleTheme();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await header.toggleTheme();

    await expect(page.locator('html')).not.toHaveAttribute('data-theme');
    await expect(header.themeToggle).toHaveText('🌙');
    expect(await storedTheme(page)).toBe('light');
    expect(await header.currentTheme()).toBe('light');
  });
});
