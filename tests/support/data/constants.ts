import type { OrderStatus } from './types';

export const MENU_ITEMS = [
  'Margherita Pizza',
  'Pepperoni Pizza',
  'Quattro Stagioni',
  'Vegetarian Delight',
  'BBQ Chicken Pizza',
] as const;

export const STATUSES: readonly OrderStatus[] = ['RECEIVED', 'DELIVERING', 'DELIVERED', 'CANCELED'];

/** Read-only seeded orders. Never update these from tests. */
export const SEEDED_ORDERS = {
  received: 'order-001',
  delivering: 'order-002',
  delivered: 'order-003',
} as const;

export const ORDER_ID_PATTERN = /^order-\d+-\d+$/;

export const APP_TITLE = 'Awesome Pizza - Order Online';

/** base64({"role":"admin"}): the hardcoded token accepted by /api/protected. */
export const ADMIN_TOKEN = 'eyJyb2xlIjoiYWRtaW4ifQ==';
/** base64({"role":"user"}) */
export const USER_TOKEN = 'eyJyb2xlIjoidXNlciJ9';

export const API_ROUTES = {
  dailyMenu: '/api/daily-menu',
  orders: '/api/orders',
  order: (id: string) => `/api/orders/${encodeURIComponent(id)}`,
  protected: '/api/protected',
  admin: '/api/admin',
} as const;

export const API_MESSAGES = {
  senderRequired: 'Order sender is required and must be a non-empty string',
  senderInvalid: 'Order sender must be a non-empty string',
  contentsRequired: 'Order contents are required and must be a non-empty array',
  contentsInvalid: 'Order contents must be a non-empty array',
  itemName: 'Each order item must have a valid name',
  itemQuantity: 'Each order item must have a valid quantity (positive number)',
  invalidStatus: 'Status must be one of: RECEIVED, DELIVERING, DELIVERED, CANCELED',
  tokenRequired: 'Token required',
  validTokenRequired: 'Valid token required',
  invalidTokenFormat: 'Invalid token format',
  notAuthorised: 'Not authorised',
  welcomeAdmin: 'Welcome, admin!',
  protectedGranted: 'Access granted to protected route',
} as const;

export const UI_MESSAGES = {
  menuLoadFailed: 'Failed to load menu',
  menuLoadError: 'Error loading menu',
  emptyCart: 'Your cart is empty',
  orderPlaced: 'Order placed successfully! Order ID:',
  orderPlaceFailed: 'Failed to place order:',
  orderPlaceError: 'Error placing order',
  orderFound: 'Order found',
  orderNotFound: 'Order not found:',
  enterOrderId: 'Please enter an order ID',
  statusUpdated: (status: OrderStatus) => `Order status updated to ${status}`,
} as const;

/** Toast auto-hide delay in ui/script.js. */
export const TOAST_DURATION_MS = 3000;
