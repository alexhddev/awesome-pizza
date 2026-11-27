import { Locator, Page } from '@playwright/test';

export class OrderManagementSection {
  readonly root: Locator;
  readonly orderIdInput: Locator;
  readonly lookUpButton: Locator;
  readonly details: Locator;
  readonly statusBadge: Locator;
  readonly itemRows: Locator;
  readonly markDeliveringButton: Locator;
  readonly markDeliveredButton: Locator;
  readonly cancelButton: Locator;
  /** All status action buttons, whatever their label. */
  readonly actionButtons: Locator;

  constructor(private readonly page: Page) {
    this.root = page.locator('#orders-section');
    this.orderIdInput = page.getByLabel('Order ID:');
    this.lookUpButton = page.getByRole('button', { name: 'Look Up Order' });
    this.details = page.locator('#order-details');
    this.statusBadge = this.details.locator('.status-badge');
    this.itemRows = this.details.locator('.content-item');
    this.markDeliveringButton = this.details.getByRole('button', { name: 'Mark as Delivering' });
    this.markDeliveredButton = this.details.getByRole('button', { name: 'Mark as Delivered' });
    this.cancelButton = this.details.getByRole('button', { name: 'Cancel Order' });
    this.actionButtons = this.details.getByRole('button');
  }

  /** Value cell of an info field in the details panel: 'Order ID', 'Customer' or 'Status'. */
  field(label: 'Order ID' | 'Customer' | 'Status'): Locator {
    return this.details
      .locator('.order-info-item')
      .filter({ has: this.page.locator('.order-info-label').getByText(label, { exact: true }) })
      .locator('.order-info-value');
  }

  itemRow(name: string): Locator {
    return this.itemRows.filter({ hasText: name });
  }

  async lookUp(id: string, { viaEnter = false } = {}): Promise<void> {
    await this.orderIdInput.fill(id);
    if (viaEnter) {
      await this.orderIdInput.press('Enter');
    } else {
      await this.lookUpButton.click();
    }
  }

  async markDelivering(): Promise<void> {
    await this.markDeliveringButton.click();
  }

  async markDelivered(): Promise<void> {
    await this.markDeliveredButton.click();
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
