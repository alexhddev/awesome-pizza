import { test, expect } from '../support/fixtures';
import { ADMIN_TOKEN, API_MESSAGES, API_ROUTES, USER_TOKEN } from '../support/data/constants';
import { makeToken } from '../support/data/builders';

test.describe('API: auth', () => {
  test('API-AUTH-01 /api/protected accepts the valid token', { tag: '@smoke' }, async ({ ordersApi }) => {
    const response = await ordersApi.getProtected(ADMIN_TOKEN);

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ success: true, message: API_MESSAGES.protectedGranted });
  });

  test.describe('API-AUTH-02 /api/protected rejects', () => {
    const cases: { name: string; headers: Record<string, string> }[] = [
      { name: 'no Authorization header', headers: {} },
      { name: 'wrong token', headers: { Authorization: 'Bearer invalidtoken' } },
      { name: 'token without Bearer prefix', headers: { Authorization: ADMIN_TOKEN } },
      { name: 'lowercase bearer prefix', headers: { Authorization: `bearer ${ADMIN_TOKEN}` } },
      { name: 'a different valid-looking admin token', headers: { Authorization: `Bearer ${makeToken({ role: 'admin', x: 1 })}` } },
    ];

    for (const { name, headers } of cases) {
      test(`${name} → 401`, async ({ request }) => {
        const response = await request.get(API_ROUTES.protected, { headers });

        expect(response.status()).toBe(401);
        expect(await response.json()).toEqual({
          success: false,
          error: 'Unauthorized',
          message: API_MESSAGES.validTokenRequired,
        });
      });
    }
  });

  test('API-AUTH-03 /api/admin welcomes an admin token', { tag: '@smoke' }, async ({ ordersApi }) => {
    const response = await ordersApi.getAdmin(ADMIN_TOKEN);

    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ success: true, message: API_MESSAGES.welcomeAdmin });
  });

  test('API-AUTH-04 /api/admin forbids a user token', async ({ ordersApi }) => {
    const response = await ordersApi.getAdmin(USER_TOKEN);

    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({ success: false, error: 'Forbidden', message: API_MESSAGES.notAuthorised });
  });

  test('API-AUTH-05 /api/admin without a token → 401', async ({ ordersApi }) => {
    const response = await ordersApi.getAdmin();

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({ success: false, error: 'Unauthorized', message: API_MESSAGES.tokenRequired });
  });

  test('API-AUTH-06 /api/admin with a token that is not JSON → 401', async ({ ordersApi }) => {
    const response = await ordersApi.getAdmin(Buffer.from('not json').toString('base64'));

    expect(response.status()).toBe(401);
    expect(await response.json()).toEqual({
      success: false,
      error: 'Unauthorized',
      message: API_MESSAGES.invalidTokenFormat,
    });
  });

  test.describe('API-AUTH-07 /api/admin with JSON that is not an object', () => {
    test(
      'token decoding to null → 401',
      {
        tag: '@security',
        annotation: { type: 'issue', description: 'TEST_PLAN §5.5: reading payload.role on null throws, server answers 500 with a stack trace' },
      },
      async ({ ordersApi }) => {
        test.fail();
        const response = await ordersApi.getAdmin(makeToken(null));

        expect(response.status()).toBe(401);
      },
    );

    test('token decoding to [] → 403', async ({ ordersApi }) => {
      const response = await ordersApi.getAdmin(makeToken([]));

      // Current behaviour: an array parses, has no role, and is treated as a non-admin.
      expect(response.status()).toBe(403);
    });
  });

  test('API-AUTH-08 CORS preflight returns allow headers', async ({ request }) => {
    const response = await request.fetch(API_ROUTES.orders, { method: 'OPTIONS' });

    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers['access-control-allow-origin']).toBe('*');
    expect(headers['access-control-allow-methods']).toContain('PUT');
    expect(headers['access-control-allow-headers']).toContain('Authorization');
  });
});
