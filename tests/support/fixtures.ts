import { test as base, expect } from '@playwright/test';
import { OrdersApi } from './api/orders-client';
import { HeaderComponent } from './pages/header.component';
import { MenuSection } from './pages/menu.section';
import { OrderFormSection } from './pages/order-form.section';
import { OrderManagementSection } from './pages/order-management.section';

type Fixtures = {
  header: HeaderComponent;
  menu: MenuSection;
  orderForm: OrderFormSection;
  orderMgmt: OrderManagementSection;
  ordersApi: OrdersApi;
};

export const test = base.extend<Fixtures>({
  header: async ({ page }, use) => {
    await use(new HeaderComponent(page));
  },
  menu: async ({ page }, use) => {
    await use(new MenuSection(page));
  },
  orderForm: async ({ page }, use) => {
    await use(new OrderFormSection(page));
  },
  orderMgmt: async ({ page }, use) => {
    await use(new OrderManagementSection(page));
  },
  ordersApi: async ({ request }, use) => {
    await use(new OrdersApi(request));
  },
});

export { expect };
