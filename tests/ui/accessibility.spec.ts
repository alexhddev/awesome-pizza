import AxeBuilder from '@axe-core/playwright';
import { Locator, Page } from '@playwright/test';
import { test, expect } from '../support/fixtures';
import { MENU_ITEMS } from '../support/data/constants';
import { uniqueSender } from '../support/data/builders';

/** Presses Tab until `target` has focus. Fails if it is not reached. */
async function tabTo(page: Page, target: Locator, maxTabs = 50): Promise<void> {
  for (let i = 0; i < maxTabs; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Could not reach ${target} with ${maxTabs} Tab presses`);
}

test.describe('Accessibility', () => {
  for (const theme of ['light', 'dark'] as const) {
    test(`UI-A11Y-01 no serious or critical axe violations (${theme})`, async ({ page, header, menu }) => {
      test.fail(
        theme === 'light',
        'Known defect TEST_PLAN §5.10: headings use --accent #ff6b35 on white (2.84:1, needs 3:1)',
      );
      await page.goto('/');
      await expect(menu.cards).toHaveCount(MENU_ITEMS.length);
      if (theme === 'dark') {
        await header.toggleTheme();
        await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
        // Colours fade over 0.3s; scanning mid-transition reports false contrast failures.
        await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
      }

      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

      const blocking = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(' ')) }));
      expect(blocking).toEqual([]);
    });
  }

  test('UI-A11Y-02 an order can be placed with the keyboard only', async ({ page, menu, orderForm, orderMgmt }) => {
    await page.goto('/');
    await expect(menu.cards).toHaveCount(MENU_ITEMS.length);
    const sender = uniqueSender('Keyboard');
    const plus = menu.card(MENU_ITEMS[0]).getByRole('button', { name: '+' });

    await tabTo(page, plus);
    await page.keyboard.press('Enter');
    await expect(menu.quantity(MENU_ITEMS[0])).toHaveText('1');

    await tabTo(page, orderForm.nameInput);
    await page.keyboard.type(sender);
    await tabTo(page, orderForm.placeOrderButton);
    await page.keyboard.press('Enter');

    await expect(orderMgmt.field('Customer')).toHaveText(sender);
  });
});
