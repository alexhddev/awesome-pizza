export const MENU_ITEMS = [
  'Margherita Pizza',
  'Pepperoni Pizza',
  'Quattro Stagioni',
  'Vegetarian Delight',
  'BBQ Chicken Pizza',
] as const;

export const APP_TITLE = 'Awesome Pizza - Order Online';

export const UI_MESSAGES = {
  menuLoadFailed: 'Failed to load menu',
  menuLoadError: 'Error loading menu',
} as const;

export const API_ROUTES = {
  dailyMenu: '/api/daily-menu',
} as const;
