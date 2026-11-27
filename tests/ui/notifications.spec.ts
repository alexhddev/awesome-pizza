import { test, expect } from '../support/fixtures';
import { TOAST_DURATION_MS, UI_MESSAGES } from '../support/data/constants';

test.describe('Notifications', () => {
  test('UI-NTF-01 toast hides after 3 seconds', async ({ page, header, orderMgmt }) => {
    // Control timers so the test does not wait in real time. install() alone keeps time flowing,
    // so pause it: from here on only runFor() moves the clock.
    const start = new Date('2026-01-01T12:00:00Z');
    await page.clock.install({ time: start });
    await page.goto('/');
    await page.clock.pauseAt(new Date(start.getTime() + 10_000));

    await orderMgmt.lookUp('');
    await expect(header.notification).toHaveText(UI_MESSAGES.enterOrderId);
    await expect(header.notification).toHaveClass(/\bshow\b/);

    await page.clock.runFor(TOAST_DURATION_MS - 100);
    await expect(header.notification, 'still shown just before the timeout').toHaveClass(/\bshow\b/);

    await page.clock.runFor(200);
    await expect(header.notification).not.toHaveClass(/\bshow\b/);
  });
});
