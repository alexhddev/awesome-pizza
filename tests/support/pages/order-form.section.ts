import { Locator, Page } from '@playwright/test';

export class OrderFormSection {
  readonly root: Locator;
  readonly nameInput: Locator;
  readonly cartRows: Locator;
  readonly emptyCartMessage: Locator;
  readonly totalItems: Locator;
  readonly placeOrderButton: Locator;

  constructor(private readonly page: Page) {
    this.root = page.locator('#order-section');
    this.nameInput = page.getByLabel('Your Name:');
    this.cartRows = page.locator('#cart-items .cart-item');
    this.emptyCartMessage = page.locator('#cart-items .empty-cart');
    this.totalItems = page.locator('#total-items');
    this.placeOrderButton = page.getByRole('button', { name: 'Place Order' });
  }

  cartRow(name: string): Locator {
    return this.cartRows.filter({
      has: this.page.locator('.cart-item-name').getByText(name, { exact: true }),
    });
  }

  cartRowQuantity(name: string): Locator {
    return this.cartRow(name).locator('.cart-item-quantity');
  }

  async fillName(name: string): Promise<void> {
    await this.nameInput.fill(name);
  }

  async remove(name: string): Promise<void> {
    await this.cartRow(name).getByRole('button', { name: 'Remove' }).click();
  }

  async placeOrder(): Promise<void> {
    await this.placeOrderButton.click();
  }
}
