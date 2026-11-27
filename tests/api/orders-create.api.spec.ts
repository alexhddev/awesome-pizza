import { test, expect } from '../support/fixtures';
import { API_MESSAGES, API_ROUTES, MENU_ITEMS, ORDER_ID_PATTERN } from '../support/data/constants';
import { buildOrder, uniqueSender } from '../support/data/builders';
import type { ApiBody, Order } from '../support/data/types';

test.describe('API: create order', () => {
  test('API-CRT-01 creates an order with one item', { tag: '@smoke' }, async ({ ordersApi }) => {
    const input = buildOrder();

    const response = await ordersApi.createOrder(input);

    expect(response.status()).toBe(201);
    const body = (await response.json()) as ApiBody<Order>;
    expect(body.success).toBe(true);
    expect(body.data).toEqual({ id: expect.stringMatching(ORDER_ID_PATTERN), status: 'RECEIVED', ...input });
  });

  test('API-CRT-02 keeps several items in order', async ({ ordersApi }) => {
    const contents = [
      { name: MENU_ITEMS[2], quantity: 3 },
      { name: MENU_ITEMS[0], quantity: 1 },
      { name: MENU_ITEMS[4], quantity: 2 },
    ];

    const response = await ordersApi.createOrder(buildOrder({ contents }));

    expect(response.status()).toBe(201);
    expect(((await response.json()) as ApiBody<Order>).data!.contents).toEqual(contents);
  });

  test('API-CRT-03 created order can be fetched', { tag: '@smoke' }, async ({ ordersApi }) => {
    const created = await ordersApi.seedOrder();

    const response = await ordersApi.getOrder(created.id);

    expect(response.status()).toBe(200);
    expect(((await response.json()) as ApiBody<Order>).data).toEqual(created);
  });

  test('API-CRT-04 trims whitespace around the sender', async ({ ordersApi }) => {
    const sender = uniqueSender();

    const response = await ordersApi.createOrder(buildOrder({ sender: `   ${sender}\t ` }));

    expect(response.status()).toBe(201);
    expect(((await response.json()) as ApiBody<Order>).data!.sender).toBe(sender);
  });

  test.describe('rejects invalid input', () => {
    const item = { name: MENU_ITEMS[0], quantity: 1 };
    const cases: { id: string; name: string; body: unknown; message: string }[] = [
      { id: 'API-CRT-05', name: 'missing sender', body: { contents: [item] }, message: API_MESSAGES.senderRequired },
      { id: 'API-CRT-05', name: 'empty sender', body: { sender: '', contents: [item] }, message: API_MESSAGES.senderRequired },
      { id: 'API-CRT-05', name: 'whitespace sender', body: { sender: '   ', contents: [item] }, message: API_MESSAGES.senderRequired },
      { id: 'API-CRT-05', name: 'non-string sender', body: { sender: 42, contents: [item] }, message: API_MESSAGES.senderRequired },
      { id: 'API-CRT-06', name: 'missing contents', body: { sender: 'A' }, message: API_MESSAGES.contentsRequired },
      { id: 'API-CRT-06', name: 'non-array contents', body: { sender: 'A', contents: item }, message: API_MESSAGES.contentsRequired },
      { id: 'API-CRT-06', name: 'empty contents', body: { sender: 'A', contents: [] }, message: API_MESSAGES.contentsRequired },
      { id: 'API-CRT-07', name: 'item without name', body: { sender: 'A', contents: [{ quantity: 1 }] }, message: API_MESSAGES.itemName },
      { id: 'API-CRT-07', name: 'item with blank name', body: { sender: 'A', contents: [{ name: '  ', quantity: 1 }] }, message: API_MESSAGES.itemName },
      { id: 'API-CRT-08', name: 'quantity 0', body: { sender: 'A', contents: [{ ...item, quantity: 0 }] }, message: API_MESSAGES.itemQuantity },
      { id: 'API-CRT-08', name: 'negative quantity', body: { sender: 'A', contents: [{ ...item, quantity: -1 }] }, message: API_MESSAGES.itemQuantity },
      { id: 'API-CRT-08', name: 'string quantity', body: { sender: 'A', contents: [{ ...item, quantity: '2' }] }, message: API_MESSAGES.itemQuantity },
      { id: 'API-CRT-08', name: 'missing quantity', body: { sender: 'A', contents: [{ name: item.name }] }, message: API_MESSAGES.itemQuantity },
    ];

    for (const { id, name, body, message } of cases) {
      test(`${id} ${name} → 400`, async ({ ordersApi }) => {
        const response = await ordersApi.createOrder(body);

        expect(response.status()).toBe(400);
        expect(await response.json()).toEqual({ success: false, error: 'Bad request', message });
      });
    }
  });

  test('API-CRT-09 ignores client-supplied status and id', async ({ ordersApi }) => {
    const response = await ordersApi.createOrder({ ...buildOrder(), status: 'DELIVERED', id: 'my-own-id' });

    expect(response.status()).toBe(201);
    const order = ((await response.json()) as ApiBody<Order>).data!;
    expect(order.status).toBe('RECEIVED');
    expect(order.id).toMatch(ORDER_ID_PATTERN);
  });

  test('API-CRT-10 malformed JSON body → 400', async ({ request }) => {
    const response = await request.post(API_ROUTES.orders, {
      headers: { 'Content-Type': 'application/json' },
      data: '{"sender": "A", "contents": [',
    });

    expect(response.status()).toBe(400);
    // Current behaviour: Express's default error page, not the API's JSON envelope.
    expect(response.headers()['content-type']).toContain('text/html');
  });

  test('API-CRT-11 orders created back to back get different ids', async ({ ordersApi }) => {
    const [first, second] = await Promise.all([ordersApi.seedOrder(), ordersApi.seedOrder()]);

    expect(first.id).not.toBe(second.id);
  });
});
