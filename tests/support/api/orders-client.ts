import { APIRequestContext, APIResponse, expect } from '@playwright/test';
import { API_ROUTES } from '../data/constants';
import { buildOrder } from '../data/builders';
import type { ApiBody, Order, OrderInput, OrderStatus } from '../data/types';

/** Thin wrapper over the REST API. Methods return the raw response so tests can assert status codes. */
export class OrdersApi {
  constructor(private readonly request: APIRequestContext) {}

  getMenu(): Promise<APIResponse> {
    return this.request.get(API_ROUTES.dailyMenu);
  }

  getOrder(id: string): Promise<APIResponse> {
    return this.request.get(API_ROUTES.order(id));
  }

  createOrder(body: unknown): Promise<APIResponse> {
    return this.request.post(API_ROUTES.orders, { data: body });
  }

  updateOrder(id: string, body: unknown): Promise<APIResponse> {
    return this.request.put(API_ROUTES.order(id), { data: body });
  }

  getProtected(token?: string): Promise<APIResponse> {
    return this.request.get(API_ROUTES.protected, { headers: authHeader(token) });
  }

  getAdmin(token?: string): Promise<APIResponse> {
    return this.request.get(API_ROUTES.admin, { headers: authHeader(token) });
  }

  /** Test setup helper: creates an order and fails fast if the API rejects it. */
  async seedOrder(overrides: Partial<OrderInput> = {}): Promise<Order> {
    const response = await this.createOrder(buildOrder(overrides));
    expect(response.status(), 'seed order should be created').toBe(201);
    return ((await response.json()) as ApiBody<Order>).data!;
  }

  /** Test setup helper: creates an order already moved to the given status. */
  async seedOrderWithStatus(status: OrderStatus, overrides: Partial<OrderInput> = {}): Promise<Order> {
    const order = await this.seedOrder(overrides);
    if (status === 'RECEIVED') return order;
    const response = await this.updateOrder(order.id, { status });
    expect(response.status(), `seed order should move to ${status}`).toBe(200);
    return ((await response.json()) as ApiBody<Order>).data!;
  }
}

function authHeader(token?: string): Record<string, string> {
  return token === undefined ? {} : { Authorization: `Bearer ${token}` };
}
