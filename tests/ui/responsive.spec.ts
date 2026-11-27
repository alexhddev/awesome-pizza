import { test, expect } from '../support/fixtures';
import { MENU_ITEMS } from '../support/data/constants';
import { uniqueSender } from '../support/data/builders';

// Runs in the `mobile` project only (see playwright.config.ts).
test.describe('Responsive layout', () => {
  test('UI-RSP-01 mobile layout has no horizontal scroll and ordering works', async ({
    page,
    menu,
    orderForm,
    orderMgmt,
  }) => {
    await page.goto('/');
    await expect(menu.cards).toHaveCount(MENU_ITEMS.length);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, 'page should not scroll horizontally').toBeLessThanOrEqual(0);

    const sender = uniqueSender('Mobile');
    await menu.increase(MENU_ITEMS[0]);
    await orderForm.fillName(sender);
    await orderForm.placeOrder();

    await expect(orderMgmt.field('Customer')).toHaveText(sender);
    await expect(orderMgmt.statusBadge).toHaveText('RECEIVED');
  });
});
