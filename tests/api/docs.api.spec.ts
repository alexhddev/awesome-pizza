import { test, expect } from '../support/fixtures';

const DOCS = '/api-docs';
const SPEC = '/api-docs/swagger.json';

type OpenApiSpec = { openapi: string; info: { title: string }; paths: Record<string, Record<string, unknown>> };

test.describe('API: docs', () => {
  test('API-DOCS-01 serves the Swagger UI page', async ({ request }) => {
    const response = await request.get(DOCS);

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(await response.text()).toContain(SPEC);
  });

  test('API-DOCS-02 serves an OpenAPI 3.0 spec documenting every endpoint', async ({ request }) => {
    const response = await request.get(SPEC);

    expect(response.status()).toBe(200);
    const spec = (await response.json()) as OpenApiSpec;
    expect(spec.openapi).toMatch(/^3\.0\./);
    expect(spec.info.title).toBe('Awesome Pizza API');

    const operations = Object.entries(spec.paths).flatMap(([path, item]) =>
      Object.keys(item)
        .filter((key) => key !== 'parameters')
        .map((method) => `${method.toUpperCase()} ${path}`),
    );
    expect(operations.sort()).toEqual(
      [
        'GET /api/daily-menu',
        'POST /api/orders',
        'GET /api/orders/{id}',
        'PUT /api/orders/{id}',
        'GET /api/protected',
        'GET /api/admin',
      ].sort(),
    );
  });
});
