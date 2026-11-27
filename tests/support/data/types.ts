// Reuse the app's own model types so tests break at compile time if the contract changes.
import type { menu_entry, order } from '../../../model/Model';

export type MenuEntry = menu_entry;
export type Order = order;
export type OrderStatus = order['status'];
export type OrderItem = order['contents'][number];

export type OrderInput = {
  sender: string;
  contents: OrderItem[];
};

export type ApiBody<T = undefined> = {
  success: boolean;
  data?: T;
  error?: string;
  message: string;
};
