import { test, expect } from '../support/fixtures';
import { SEEDED_ORDERS } from '../support/data/constants';
import type { ApiBody, Order } from '../support/data/types';

test.describe('API: get order', () => {
  test('API-GET-01 returns a seeded order', { tag: '@smoke' }, async ({ ordersApi }) => {
    const response = await ordersApi.getOrder(SEEDED_ORDERS.delivered);

    expect(response.status()).toBe(200);
    const body = (await response.json()) as ApiBody<Order>;
    expect(body.success).toBe(true);
    expect(body.data).toEqual({
      id: SEEDED_ORDERS.delivered,
      sender: 'Mike Johnson',
      status: 'DELIVERED',
      contents: [{ name: 'Quattro Stagioni', quantity: 3 }],
    });
  });

  test('API-GET-02 unknown id → 404', async ({ ordersApi }) => {
    const response = await ordersApi.getOrder('order-does-not-exist');

    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({
      success: false,
      error: 'Not found',
      message: "Order with ID 'order-does-not-exist' not found",
    });
  });

  for (const id of ['weird id/?#', '<script>', '../daily-menu', 'ünïcödé']) {
    test(`API-GET-03 id with special characters "${id}" → 404`, async ({ ordersApi }) => {
      const response = await ordersApi.getOrder(id);

      expect(response.status()).toBe(404);
      expect(((await response.json()) as ApiBody).success).toBe(false);
    });
  }
});
