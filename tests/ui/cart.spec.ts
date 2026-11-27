import { test, expect } from '../support/fixtures';
import { MENU_ITEMS, UI_MESSAGES } from '../support/data/constants';

const [MARGHERITA, PEPPERONI, QUATTRO] = MENU_ITEMS;

test.describe('Cart', () => {
  test.beforeEach(async ({ page, menu }) => {
    await page.goto('/');
    await expect(menu.cards).toHaveCount(MENU_ITEMS.length);
  });

  test('UI-CART-01 starts empty with Place Order disabled', async ({ orderForm }) => {
    await expect(orderForm.emptyCartMessage).toHaveText(UI_MESSAGES.emptyCart);
    await expect(orderForm.cartRows).toHaveCount(0);
    await expect(orderForm.totalItems).toHaveText('0');
    await expect(orderForm.placeOrderButton).toBeDisabled();
  });

  test('UI-CART-02 + adds one pizza to the cart', async ({ menu, orderForm }) => {
    await menu.increase(MARGHERITA);

    await expect(menu.quantity(MARGHERITA)).toHaveText('1');
    await expect(orderForm.cartRows).toHaveCount(1);
    await expect(orderForm.cartRowQuantity(MARGHERITA)).toHaveText('Quantity: 1');
    await expect(orderForm.totalItems).toHaveText('1');
    await expect(orderForm.emptyCartMessage).toHaveCount(0);
  });

  test('UI-CART-03 quantities and total add up across pizzas', async ({ menu, orderForm }) => {
    await menu.increase(MARGHERITA, 3);
    await menu.increase(PEPPERONI, 2);
    await menu.increase(QUATTRO);

    const expected = [
      [MARGHERITA, 3],
      [PEPPERONI, 2],
      [QUATTRO, 1],
    ] as const;
    for (const [name, qty] of expected) {
      await expect.soft(menu.quantity(name)).toHaveText(String(qty));
      await expect.soft(orderForm.cartRowQuantity(name)).toHaveText(`Quantity: ${qty}`);
    }
    await expect(orderForm.cartRows).toHaveCount(expected.length);
    await expect(orderForm.totalItems).toHaveText('6');
  });

  test('UI-CART-04 − down to 0 removes the row', async ({ menu, orderForm }) => {
    await menu.increase(MARGHERITA, 2);
    await menu.increase(PEPPERONI);

    await menu.decrease(MARGHERITA);
    await expect(orderForm.cartRowQuantity(MARGHERITA)).toHaveText('Quantity: 1');
    await menu.decrease(MARGHERITA);

    await expect(menu.quantity(MARGHERITA)).toHaveText('0');
    await expect(orderForm.cartRow(MARGHERITA)).toHaveCount(0);
    await expect(orderForm.cartRows).toHaveCount(1);
    await expect(orderForm.totalItems).toHaveText('1');
  });

  test('UI-CART-05 − at 0 does nothing', async ({ menu, orderForm }) => {
    await menu.decrease(MARGHERITA);

    await expect(menu.quantity(MARGHERITA)).toHaveText('0');
    await expect(orderForm.cartRows).toHaveCount(0);
    await expect(orderForm.totalItems).toHaveText('0');

    // A later + must start from 1, not from a hidden negative count.
    await menu.increase(MARGHERITA);
    await expect(menu.quantity(MARGHERITA)).toHaveText('1');
  });

  test('UI-CART-06 Remove deletes the row and resets the card', async ({ menu, orderForm }) => {
    await menu.increase(MARGHERITA, 3);
    await menu.increase(PEPPERONI);

    await orderForm.remove(MARGHERITA);

    await expect(orderForm.cartRow(MARGHERITA)).toHaveCount(0);
    await expect(menu.quantity(MARGHERITA)).toHaveText('0');
    await expect(orderForm.cartRows).toHaveCount(1);
    await expect(orderForm.totalItems).toHaveText('1');
  });

  test('UI-CART-07 removing the last item empties the cart', async ({ menu, orderForm }) => {
    await orderForm.fillName('Someone');
    await menu.increase(MARGHERITA);
    await expect(orderForm.placeOrderButton).toBeEnabled();

    await orderForm.remove(MARGHERITA);

    await expect(orderForm.emptyCartMessage).toHaveText(UI_MESSAGES.emptyCart);
    await expect(orderForm.totalItems).toHaveText('0');
    await expect(orderForm.placeOrderButton).toBeDisabled();
  });
});
