import { test, expect } from '../support/fixtures';
import { MENU_ITEMS } from '../support/data/constants';
import type { ApiBody, MenuEntry } from '../support/data/types';

test.describe('API: daily menu', () => {
  test('API-MENU-01 returns the menu', { tag: '@smoke' }, async ({ ordersApi }) => {
    const response = await ordersApi.getMenu();

    expect(response.status()).toBe(200);
    const body = (await response.json()) as ApiBody<MenuEntry[]>;
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(MENU_ITEMS.length);
    expect(body.data!.map((item) => item.name)).toEqual([...MENU_ITEMS]);
  });

  test('API-MENU-02 every item has non-empty name, description and imageUrl', async ({ ordersApi }) => {
    const { data } = (await (await ordersApi.getMenu()).json()) as ApiBody<MenuEntry[]>;

    for (const item of data!) {
      for (const field of ['name', 'description', 'imageUrl'] as const) {
        expect.soft(typeof item[field], `${item.name}.${field} type`).toBe('string');
        expect.soft(item[field].trim(), `${item.name}.${field}`).not.toBe('');
      }
    }
  });

  test('API-MENU-03 every imageUrl resolves to an image', async ({ ordersApi, request }) => {
    const { data } = (await (await ordersApi.getMenu()).json()) as ApiBody<MenuEntry[]>;

    for (const item of data!) {
      const image = await request.get(`/${item.imageUrl}`);
      expect.soft(image.status(), item.imageUrl).toBe(200);
      expect.soft(image.headers()['content-type'], item.imageUrl).toMatch(/^image\//);
    }
  });
});
