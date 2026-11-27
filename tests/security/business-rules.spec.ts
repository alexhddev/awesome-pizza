import { test, expect } from '../support/fixtures';
import { API_ROUTES, MENU_ITEMS, SEEDED_ORDERS, UI_MESSAGES } from '../support/data/constants';
import { buildOrder, makeToken } from '../support/data/builders';
import type { OrderStatus } from '../support/data/types';

// Each test asserts the CORRECT behaviour and is marked test.fail() while the defect exists.
// When a defect is fixed, Playwright reports "expected to fail but passed": remove the test.fail() line.
// §5.5 (null token → 500) lives in api/auth.api.spec.ts as API-AUTH-07.

test.describe('Business rules and auth defects', { tag: '@security' }, () => {
  test('§5.2 /api/admin rejects a forged admin token', async ({ ordersApi }) => {
    test.fail(true, 'Known defect TEST_PLAN §5.2: unsigned base64 token is trusted');

    const response = await ordersApi.getAdmin(makeToken({ role: 'admin', forgedBy: 'tests' }));

    expect(response.status()).toBe(401);
  });

  test.describe('§5.3 status transitions', () => {
    const illegal: [from: OrderStatus, to: OrderStatus][] = [
      ['DELIVERED', 'RECEIVED'],
      ['DELIVERED', 'DELIVERING'],
      ['CANCELED', 'DELIVERING'],
      ['CANCELED', 'RECEIVED'],
    ];

    for (const [from, to] of illegal) {
      test(`${from} → ${to} is rejected`, async ({ ordersApi }) => {
        test.fail(true, 'Known defect TEST_PLAN §5.3: API has no status transition rules');
        const order = await ordersApi.seedOrderWithStatus(from);

        const response = await ordersApi.updateOrder(order.id, { status: to });

        expect(response.status()).toBe(400);
      });
    }
  });

  test.describe('§5.4 order contents validation', () => {
    const invalid = [
      { name: 'item not on the menu', contents: [{ name: 'Sushi', quantity: 1 }] },
      { name: 'fractional quantity', contents: [{ name: MENU_ITEMS[0], quantity: 1.5 }] },
      { name: 'absurd quantity', contents: [{ name: MENU_ITEMS[0], quantity: 1_000_000 }] },
    ];

    for (const { name, contents } of invalid) {
      test(`${name} is rejected`, async ({ ordersApi }) => {
        test.fail(true, 'Known defect TEST_PLAN §5.4: item names and quantities are barely validated');

        const response = await ordersApi.createOrder(buildOrder({ contents }));

        expect(response.status()).toBe(400);
      });
    }
  });

  test('§5.12 POST without a JSON body is a 400, not a 500', async ({ request }) => {
    test.fail(true, 'Known defect TEST_PLAN §5.12: handler destructures an undefined req.body');

    const response = await request.post(API_ROUTES.orders, {
      headers: { 'Content-Type': 'text/plain' },
      data: 'sender=A',
    });

    expect(response.status()).toBe(400);
  });

  test.describe('§5.6 order id is not URL-encoded in UI lookups', () => {
    for (const suffix of ['?x=1', '#frag']) {
      test(`"${SEEDED_ORDERS.received}${suffix}" is not found`, async ({ page, header, orderMgmt }) => {
        test.fail(true, 'Known defect TEST_PLAN §5.6: lookup builds the URL from raw input');
        await page.goto('/');

        await orderMgmt.lookUp(`${SEEDED_ORDERS.received}${suffix}`);

        await expect(header.notification).toContainText(UI_MESSAGES.orderNotFound);
        await expect(orderMgmt.details).toBeHidden();
      });
    }
  });

  test('§5.7 menu item with an apostrophe can be added to the cart', async ({ page, menu, orderForm }) => {
    test.fail(true, "Known defect TEST_PLAN §5.7: inline onclick='…' breaks on apostrophes");
    const name = "Chef's Special";
    await page.route(`**${API_ROUTES.dailyMenu}`, (route) =>
      route.fulfill({
        json: { success: true, data: [{ name, description: 'Test item', imageUrl: 'assets/none.png' }], message: 'ok' },
      }),
    );
    await page.goto('/');
    await expect(menu.card(name)).toBeVisible();

    await menu.increase(name);

    await expect(orderForm.cartRowQuantity(name)).toHaveText('Quantity: 1', { timeout: 2000 });
  });
});
