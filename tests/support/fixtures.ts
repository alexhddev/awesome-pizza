import { test as base, expect } from '@playwright/test';
import { HeaderComponent } from './pages/header.component';
import { MenuSection } from './pages/menu.section';

type Fixtures = {
  header: HeaderComponent;
  menu: MenuSection;
};

export const test = base.extend<Fixtures>({
  header: async ({ page }, use) => {
    await use(new HeaderComponent(page));
  },
  menu: async ({ page }, use) => {
    await use(new MenuSection(page));
  },
});

export { expect };
