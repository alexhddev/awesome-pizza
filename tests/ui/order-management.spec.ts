import { test, expect } from '../support/fixtures';
import { MENU_ITEMS, STATUSES, UI_MESSAGES } from '../support/data/constants';

test.describe('Order management', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('UI-MGT-01 looks up an order with the button', async ({ ordersApi, header, orderMgmt }) => {
    const order = await ordersApi.seedOrder({
      contents: [
        { name: MENU_ITEMS[1], quantity: 2 },
        { name: MENU_ITEMS[4], quantity: 1 },
      ],
    });

    await orderMgmt.lookUp(order.id);

    await expect(header.notification).toHaveText(UI_MESSAGES.orderFound);
    await expect(header.notification).toHaveClass(/\bsuccess\b/);
    await expect(orderMgmt.details).toBeVisible();
    await expect(orderMgmt.field('Order ID')).toHaveText(order.id);
    await expect(orderMgmt.field('Customer')).toHaveText(order.sender);
    await expect(orderMgmt.statusBadge).toHaveText('RECEIVED');
    await expect(orderMgmt.itemRows).toHaveText([`${MENU_ITEMS[1]} ×2`, `${MENU_ITEMS[4]} ×1`]);
  });

  test('UI-MGT-02 looks up an order with Enter', async ({ ordersApi, header, orderMgmt }) => {
    const order = await ordersApi.seedOrder();

    await orderMgmt.lookUp(order.id, { viaEnter: true });

    await expect(header.notification).toHaveText(UI_MESSAGES.orderFound);
    await expect(orderMgmt.field('Order ID')).toHaveText(order.id);
  });

  test('UI-MGT-03 empty input asks for an order id', async ({ page, header, orderMgmt }) => {
    let apiCalled = false;
    page.on('request', (req) => {
      if (req.url().includes('/api/orders')) apiCalled = true;
    });

    await orderMgmt.lookUp('   ');

    await expect(header.notification).toHaveText(UI_MESSAGES.enterOrderId);
    await expect(header.notification).toHaveClass(/\berror\b/);
    await expect(orderMgmt.details).toBeHidden();
    expect(apiCalled, 'no API call for an empty id').toBe(false);
  });

  test('UI-MGT-04 unknown id shows not found and hides details', async ({ ordersApi, header, orderMgmt }) => {
    // Show a valid order first, so we can check the panel gets hidden again.
    const order = await ordersApi.seedOrder();
    await orderMgmt.lookUp(order.id);
    await expect(orderMgmt.details).toBeVisible();

    await orderMgmt.lookUp('order-does-not-exist');

    await expect(header.notification).toHaveText(
      `${UI_MESSAGES.orderNotFound} Order with ID 'order-does-not-exist' not found`,
    );
    await expect(header.notification).toHaveClass(/\berror\b/);
    await expect(orderMgmt.details).toBeHidden();
  });

  test('UI-MGT-05 RECEIVED order offers Delivering and Cancel', async ({ ordersApi, orderMgmt }) => {
    const order = await ordersApi.seedOrder();

    await orderMgmt.lookUp(order.id);

    await expect(orderMgmt.actionButtons).toHaveText(['Mark as Delivering', 'Cancel Order']);
  });

  test('UI-MGT-06 RECEIVED → Mark as Delivering', async ({ ordersApi, header, orderMgmt }) => {
    const order = await ordersApi.seedOrder();
    await orderMgmt.lookUp(order.id);

    await orderMgmt.markDelivering();

    await expect(header.notification).toHaveText(UI_MESSAGES.statusUpdated('DELIVERING'));
    await expect(orderMgmt.statusBadge).toHaveText('DELIVERING');
    await expect(orderMgmt.actionButtons).toHaveText(['Mark as Delivered']);
  });

  test('UI-MGT-07 DELIVERING → Mark as Delivered', async ({ ordersApi, header, orderMgmt }) => {
    const order = await ordersApi.seedOrderWithStatus('DELIVERING');
    await orderMgmt.lookUp(order.id);

    await orderMgmt.markDelivered();

    await expect(header.notification).toHaveText(UI_MESSAGES.statusUpdated('DELIVERED'));
    await expect(orderMgmt.statusBadge).toHaveText('DELIVERED');
    await expect(orderMgmt.actionButtons).toHaveCount(0);
  });

  test('UI-MGT-08 RECEIVED → Cancel Order', async ({ ordersApi, header, orderMgmt }) => {
    const order = await ordersApi.seedOrder();
    await orderMgmt.lookUp(order.id);

    await orderMgmt.cancel();

    await expect(header.notification).toHaveText(UI_MESSAGES.statusUpdated('CANCELED'));
    await expect(orderMgmt.statusBadge).toHaveText('CANCELED');
    await expect(orderMgmt.actionButtons).toHaveCount(0);
  });

  for (const status of STATUSES) {
    test(`UI-MGT-09 ${status} badge has status-${status.toLowerCase()} class`, async ({ ordersApi, orderMgmt }) => {
      const order = await ordersApi.seedOrderWithStatus(status);

      await orderMgmt.lookUp(order.id);

      await expect(orderMgmt.statusBadge).toHaveText(status);
      await expect(orderMgmt.statusBadge).toHaveClass(new RegExp(`\\bstatus-${status.toLowerCase()}\\b`));
    });
  }

  test('UI-MGT-10 status change survives a reload', async ({ page, ordersApi, orderMgmt }) => {
    const order = await ordersApi.seedOrder();
    await orderMgmt.lookUp(order.id);
    await orderMgmt.markDelivering();
    await expect(orderMgmt.statusBadge).toHaveText('DELIVERING');

    await page.reload();
    await orderMgmt.lookUp(order.id);

    await expect(orderMgmt.statusBadge).toHaveText('DELIVERING');
  });
});
