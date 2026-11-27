import { test, expect } from '../support/fixtures';
import { MENU_ITEMS } from '../support/data/constants';
import { uniqueSender } from '../support/data/builders';
import type { ApiBody, Order } from '../support/data/types';

const [MARGHERITA, , QUATTRO] = MENU_ITEMS;

test.describe('Order lifecycle', () => {
  test('E2E-01 place → deliver → reload → look up', { tag: '@smoke' }, async ({ page, menu, orderForm, orderMgmt }) => {
    const sender = uniqueSender('E2E');

    await test.step('place an order with 2 pizzas', async () => {
      await page.goto('/');
      await menu.increase(MARGHERITA);
      await menu.increase(QUATTRO, 2);
      await orderForm.fillName(sender);
      await orderForm.placeOrder();
      await expect(orderMgmt.statusBadge).toHaveText('RECEIVED');
    });

    const orderId = await orderMgmt.orderIdInput.inputValue();

    await test.step('move it to DELIVERING and DELIVERED', async () => {
      await orderMgmt.markDelivering();
      await expect(orderMgmt.statusBadge).toHaveText('DELIVERING');
      await orderMgmt.markDelivered();
      await expect(orderMgmt.statusBadge).toHaveText('DELIVERED');
    });

    await test.step('reload and look it up again', async () => {
      await page.reload();
      await orderMgmt.lookUp(orderId);
      await expect(orderMgmt.field('Customer')).toHaveText(sender);
      await expect(orderMgmt.statusBadge).toHaveText('DELIVERED');
      await expect(orderMgmt.itemRows).toHaveCount(2);
      await expect(orderMgmt.actionButtons).toHaveCount(0);
    });
  });

  test('E2E-02 order placed in the UI is stored by the API', { tag: '@smoke' }, async ({ page, menu, orderForm, orderMgmt, ordersApi }) => {
    const sender = uniqueSender('E2E');
    await page.goto('/');
    await menu.increase(QUATTRO, 2);
    await menu.increase(MARGHERITA);
    await orderForm.fillName(sender);
    await orderForm.placeOrder();
    await expect(orderMgmt.statusBadge).toHaveText('RECEIVED');
    const orderId = await orderMgmt.orderIdInput.inputValue();

    const response = await ordersApi.getOrder(orderId);

    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data).toEqual({
      id: orderId,
      sender,
      status: 'RECEIVED',
      contents: [
        { name: QUATTRO, quantity: 2 },
        { name: MARGHERITA, quantity: 1 },
      ],
    });
  });

  test('E2E-03 API-created order is canceled in the UI', async ({ page, ordersApi, orderMgmt }) => {
    const order = await ordersApi.seedOrder();

    await page.goto('/');
    await orderMgmt.lookUp(order.id);
    await expect(orderMgmt.field('Customer')).toHaveText(order.sender);
    await orderMgmt.cancel();
    await expect(orderMgmt.statusBadge).toHaveText('CANCELED');

    const fetched = (await (await ordersApi.getOrder(order.id)).json()) as ApiBody<Order>;
    expect(fetched.data!.status).toBe('CANCELED');
  });
});
