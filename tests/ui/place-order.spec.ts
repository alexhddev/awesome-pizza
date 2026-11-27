import { test, expect } from '../support/fixtures';
import { API_ROUTES, MENU_ITEMS, ORDER_ID_PATTERN, UI_MESSAGES } from '../support/data/constants';
import { uniqueSender } from '../support/data/builders';
import type { ApiBody, Order } from '../support/data/types';

const [MARGHERITA, PEPPERONI] = MENU_ITEMS;

const isCreateOrder = (url: string, method: string) => method === 'POST' && url.endsWith(API_ROUTES.orders);

test.describe('Place order', () => {
  test.beforeEach(async ({ page, menu }) => {
    await page.goto('/');
    await expect(menu.cards).toHaveCount(MENU_ITEMS.length);
  });

  test('UI-ORD-01 Place Order is enabled only with items and a name', async ({ menu, orderForm }) => {
    const button = orderForm.placeOrderButton;

    await expect(button, 'no items, no name').toBeDisabled();

    await orderForm.fillName('Alice');
    await expect(button, 'name only').toBeDisabled();

    await menu.increase(MARGHERITA);
    await expect(button, 'items and name').toBeEnabled();

    await orderForm.fillName('');
    await expect(button, 'items only').toBeDisabled();
  });

  test('UI-ORD-02 whitespace-only name keeps the button disabled', async ({ menu, orderForm }) => {
    await menu.increase(MARGHERITA);

    await orderForm.fillName('    ');

    await expect(orderForm.placeOrderButton).toBeDisabled();
  });

  test('UI-ORD-03 happy path places the order', { tag: '@smoke' }, async ({ page, header, menu, orderForm, orderMgmt }) => {
    const sender = uniqueSender();
    await menu.increase(MARGHERITA, 2);
    await menu.increase(PEPPERONI);
    await orderForm.fillName(sender);

    const responsePromise = page.waitForResponse((res) => isCreateOrder(res.url(), res.request().method()));
    await orderForm.placeOrder();
    const order = ((await (await responsePromise).json()) as ApiBody<Order>).data!;

    expect(order.id).toMatch(ORDER_ID_PATTERN);
    await expect(header.notification).toHaveText(`${UI_MESSAGES.orderPlaced} ${order.id}`);
    await expect(header.notification).toHaveClass(/\bsuccess\b/);

    // Form is reset.
    await expect(orderForm.cartRows).toHaveCount(0);
    await expect(orderForm.nameInput).toHaveValue('');
    await expect(orderForm.totalItems).toHaveText('0');
    await expect(orderForm.placeOrderButton).toBeDisabled();
    await expect(menu.quantity(MARGHERITA)).toHaveText('0');

    // The new order is shown in Order Management.
    await expect(orderMgmt.orderIdInput).toHaveValue(order.id);
    await expect(orderMgmt.details).toBeVisible();
    await expect(orderMgmt.field('Order ID')).toHaveText(order.id);
    await expect(orderMgmt.field('Customer')).toHaveText(sender);
    await expect(orderMgmt.statusBadge).toHaveText('RECEIVED');
    await expect(orderMgmt.itemRows).toHaveText([`${MARGHERITA} ×2`, `${PEPPERONI} ×1`]);
  });

  test('UI-ORD-04 sends the cart as the POST body', async ({ page, menu, orderForm }) => {
    const sender = uniqueSender();
    await menu.increase(PEPPERONI);
    await menu.increase(MARGHERITA, 3);
    await orderForm.fillName(sender);

    const requestPromise = page.waitForRequest((req) => isCreateOrder(req.url(), req.method()));
    await orderForm.placeOrder();
    const request = await requestPromise;

    expect(request.headers()['content-type']).toContain('application/json');
    expect(request.postDataJSON()).toEqual({
      sender,
      contents: [
        { name: PEPPERONI, quantity: 1 },
        { name: MARGHERITA, quantity: 3 },
      ],
    });
  });

  test('UI-ORD-05 API rejection shows the error and keeps the cart', async ({ page, header, menu, orderForm }) => {
    const apiMessage = 'Order contents are required and must be a non-empty array';
    await page.route(`**${API_ROUTES.orders}`, (route) =>
      route.fulfill({ status: 400, json: { success: false, error: 'Bad request', message: apiMessage } }),
    );
    await menu.increase(MARGHERITA, 2);
    await orderForm.fillName('Alice');

    await orderForm.placeOrder();

    await expect(header.notification).toHaveText(`${UI_MESSAGES.orderPlaceFailed} ${apiMessage}`);
    await expect(header.notification).toHaveClass(/\berror\b/);
    await expect(orderForm.cartRowQuantity(MARGHERITA)).toHaveText('Quantity: 2');
    await expect(orderForm.nameInput).toHaveValue('Alice');
    await expect(orderForm.placeOrderButton).toBeEnabled();
  });

  test('UI-ORD-06 network failure shows a generic error', async ({ page, header, menu, orderForm }) => {
    await page.route(`**${API_ROUTES.orders}`, (route) => route.abort('failed'));
    await menu.increase(MARGHERITA);
    await orderForm.fillName('Alice');

    await orderForm.placeOrder();

    await expect(header.notification).toHaveText(UI_MESSAGES.orderPlaceError);
    await expect(header.notification).toHaveClass(/\berror\b/);
    await expect(orderForm.cartRows).toHaveCount(1);
  });

  test('UI-ORD-07 name is trimmed in the order details', async ({ menu, orderForm, orderMgmt }) => {
    const sender = uniqueSender();
    await menu.increase(MARGHERITA);
    await orderForm.fillName(`   ${sender}   `);

    await orderForm.placeOrder();

    await expect(orderMgmt.field('Customer')).toHaveText(sender);
  });
});
