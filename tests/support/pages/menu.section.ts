import { Locator, Page, expect } from '@playwright/test';

export class MenuSection {
  readonly root: Locator;
  readonly heading: Locator;
  readonly cards: Locator;
  readonly cardTitles: Locator;

  constructor(private readonly page: Page) {
    this.root = page.locator('#menu-section');
    this.heading = this.root.getByRole('heading', { name: "Today's Menu", level: 2 });
    this.cards = page.locator('#menu-container .menu-item');
    this.cardTitles = this.cards.getByRole('heading', { level: 3 });
  }

  card(name: string): Locator {
    return this.cards.filter({
      has: this.page.getByRole('heading', { name, exact: true, level: 3 }),
    });
  }

  image(name: string): Locator {
    return this.card(name).getByRole('img');
  }

  description(name: string): Locator {
    return this.card(name).locator('p');
  }

  quantity(name: string): Locator {
    return this.card(name).locator('.quantity-display');
  }

  async increase(name: string, times = 1): Promise<void> {
    for (let i = 0; i < times; i++) {
      await this.card(name).getByRole('button', { name: '+' }).click();
    }
  }

  async decrease(name: string): Promise<void> {
    await this.card(name).getByRole('button', { name: '−' }).click();
  }

  /** Waits until every rendered menu image has finished loading and decoded to real pixels. */
  async expectImagesLoaded(): Promise<void> {
    const images = this.cards.getByRole('img');
    for (const image of await images.all()) {
      const alt = await image.getAttribute('alt');
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0)), {
          message: `image "${alt}" should load`,
        })
        .toBeGreaterThan(0);
    }
  }
}
