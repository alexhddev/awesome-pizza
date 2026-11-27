import { Locator, Page } from '@playwright/test';

export class HeaderComponent {
  readonly title: Locator;
  readonly themeToggle: Locator;
  /** Global toast; lives outside the header but is shared app chrome. */
  readonly notification: Locator;

  constructor(private readonly page: Page) {
    this.title = page.getByRole('heading', { name: '🍕 Awesome Pizza', level: 1 });
    this.themeToggle = page.getByRole('button', { name: 'Toggle dark theme' });
    this.notification = page.locator('#notification');
  }

  async toggleTheme(): Promise<void> {
    await this.themeToggle.click();
  }

  async currentTheme(): Promise<'dark' | 'light'> {
    const theme = await this.page.locator('html').getAttribute('data-theme');
    return theme === 'dark' ? 'dark' : 'light';
  }
}
