import { test, expect } from '../support/fixtures';
import { API_MESSAGES, MENU_ITEMS, STATUSES } from '../support/data/constants';
import { uniqueSender } from '../support/data/builders';
import type { ApiBody, Order } from '../support/data/types';

test.describe('API: update order', () => {
  test('API-UPD-01 accepts every valid status', async ({ ordersApi }) => {
    const order = await ordersApi.seedOrder();

    for (const status of STATUSES) {
      const response = await ordersApi.updateOrder(order.id, { status });

      expect(response.status(), status).toBe(200);
      expect(((await response.json()) as ApiBody<Order>).data!.status).toBe(status);
    }
  });

  test('API-UPD-02 updating only sender leaves other fields unchanged', async ({ ordersApi }) => {
    const order = await ordersApi.seedOrder();
    const sender = uniqueSender('Renamed');

    const response = await ordersApi.updateOrder(order.id, { sender: `  ${sender}  ` });

    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data).toEqual({ ...order, sender });
  });

  test('API-UPD-02 updating only contents leaves other fields unchanged', async ({ ordersApi }) => {
    const order = await ordersApi.seedOrder();
    const contents = [{ name: MENU_ITEMS[3], quantity: 4 }];

    const response = await ordersApi.updateOrder(order.id, { contents });

    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data).toEqual({ ...order, contents });
  });

  test('API-UPD-03 full update changes every field and persists', async ({ ordersApi }) => {
    const order = await ordersApi.seedOrder();
    const update = {
      sender: uniqueSender('Full'),
      status: 'DELIVERING' as const,
      contents: [
        { name: MENU_ITEMS[1], quantity: 2 },
        { name: MENU_ITEMS[2], quantity: 1 },
      ],
    };

    const response = await ordersApi.updateOrder(order.id, update);

    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data).toEqual({ id: order.id, ...update });
    const fetched = (await (await ordersApi.getOrder(order.id)).json()) as ApiBody<Order>;
    expect(fetched.data).toEqual({ id: order.id, ...update });
  });

  test.describe('rejects invalid input', () => {
    const cases: { id: string; name: string; body: unknown; message: string }[] = [
      { id: 'API-UPD-04', name: 'unknown status', body: { status: 'INVALID' }, message: API_MESSAGES.invalidStatus },
      { id: 'API-UPD-04', name: 'lowercase status', body: { status: 'delivered' }, message: API_MESSAGES.invalidStatus },
      { id: 'API-UPD-05', name: 'blank sender', body: { sender: '  ' }, message: API_MESSAGES.senderInvalid },
      { id: 'API-UPD-05', name: 'empty contents', body: { contents: [] }, message: API_MESSAGES.contentsInvalid },
      { id: 'API-UPD-05', name: 'item without name', body: { contents: [{ quantity: 1 }] }, message: API_MESSAGES.itemName },
      { id: 'API-UPD-05', name: 'item with zero quantity', body: { contents: [{ name: MENU_ITEMS[0], quantity: 0 }] }, message: API_MESSAGES.itemQuantity },
    ];

    for (const { id, name, body, message } of cases) {
      test(`${id} ${name} → 400 and order unchanged`, async ({ ordersApi }) => {
        const order = await ordersApi.seedOrder();

        const response = await ordersApi.updateOrder(order.id, body);

        expect(response.status()).toBe(400);
        expect(await response.json()).toEqual({ success: false, error: 'Bad request', message });
        const fetched = (await (await ordersApi.getOrder(order.id)).json()) as ApiBody<Order>;
        expect(fetched.data).toEqual(order);
      });
    }
  });

  test('API-UPD-06 unknown id → 404', async ({ ordersApi }) => {
    const response = await ordersApi.updateOrder('order-does-not-exist', { status: 'DELIVERED' });

    expect(response.status()).toBe(404);
    expect(((await response.json()) as ApiBody).error).toBe('Not found');
  });

  test('API-UPD-07 empty body returns the order unchanged', async ({ ordersApi }) => {
    const order = await ordersApi.seedOrder();

    const response = await ordersApi.updateOrder(order.id, {});

    // Current behaviour: an empty update is accepted as a no-op.
    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data).toEqual(order);
  });

  test('API-UPD-08 id in the body cannot change the order id', async ({ ordersApi }) => {
    const order = await ordersApi.seedOrder();

    const response = await ordersApi.updateOrder(order.id, { id: 'hijacked-id', status: 'DELIVERING' });

    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data!.id).toBe(order.id);
    expect((await ordersApi.getOrder('hijacked-id')).status()).toBe(404);
  });
});
