import { MENU_ITEMS } from './constants';
import type { OrderInput } from './types';

let counter = 0;

/** Unique per call and per worker, so parallel tests never share an order. */
export function uniqueSender(prefix = 'Test User'): string {
  counter += 1;
  return `${prefix} ${process.pid}-${Date.now()}-${counter}`;
}

export function buildOrder(overrides: Partial<OrderInput> = {}): OrderInput {
  return {
    sender: uniqueSender(),
    contents: [{ name: MENU_ITEMS[0], quantity: 1 }],
    ...overrides,
  };
}

/** Builds an unsigned bearer token the way the app expects: base64(JSON). */
export function makeToken(payload: unknown): string {
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}
