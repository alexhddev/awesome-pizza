import { test, expect } from '../support/fixtures';

// TEST_PLAN §5.1: order details are rendered with innerHTML, so stored HTML runs in the viewer's browser.
// These tests assert the SAFE behaviour and are expected to fail until the UI escapes its output.
const payload = (marker: string) => `<img src=x onerror="window.${marker}=true">`;

test.describe('Stored XSS in order details', { tag: '@security' }, () => {
  test('sender is rendered as text, not HTML', async ({ page, ordersApi, orderMgmt }) => {
    test.fail(true, 'Known defect TEST_PLAN §5.1: sender is injected with innerHTML');
    const order = await ordersApi.seedOrder({ sender: payload('xssSender') });

    await page.goto('/');
    await orderMgmt.lookUp(order.id);
    await expect(orderMgmt.details).toBeVisible();

    // If the payload was parsed as HTML, a real <img> element exists in the panel.
    await expect(orderMgmt.details.locator('img'), 'payload must not become an element').toHaveCount(0);
    await expect(orderMgmt.field('Customer')).toHaveText(order.sender);
  });

  test('item name is rendered as text, not HTML', async ({ page, ordersApi, orderMgmt }) => {
    test.fail(true, 'Known defect TEST_PLAN §5.1/§5.4: any item name is accepted and injected with innerHTML');
    const order = await ordersApi.seedOrder({ contents: [{ name: payload('xssItem'), quantity: 1 }] });

    await page.goto('/');
    await orderMgmt.lookUp(order.id);
    await expect(orderMgmt.details).toBeVisible();

    await expect(orderMgmt.details.locator('img'), 'payload must not become an element').toHaveCount(0);
    await expect(orderMgmt.itemRows.first()).toContainText(payload('xssItem'));
  });
});
