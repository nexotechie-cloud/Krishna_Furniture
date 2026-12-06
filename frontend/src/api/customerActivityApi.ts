import api from './axios';

export type ActivityType = 'PAGE_VIEW' | 'PRODUCT_VIEW' | 'ADD_TO_CART' | 'REMOVE_FROM_CART' | 'WISHLIST_ADD' | 'WISHLIST_REMOVE' | 'BUY_NOW' | 'CHECKOUT_STARTED' | 'ORDER_COMPLETED' | 'ORDER_CANCELLED' | 'REVIEW_SUBMITTED' | 'REVIEW_UPDATED' | 'REVIEW_DELETED' | 'ENQUIRY_SUBMITTED' | 'FEATURE_INTERACTION';
export type ActivityEvent = { activity_type: ActivityType; page_name?: string; page_url?: string; product_type?: string; product_id?: number; details?: Record<string, string | number | boolean>; };

export const createActivityKey = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  globalThis.crypto?.getRandomValues?.(bytes);
  if (!bytes.some(Boolean)) bytes.forEach((_value, index) => { bytes[index] = Math.floor(Math.random() * 256); });
  bytes[6] = (bytes[6] & 0x0f) | 0x40; bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((value) => value.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

export const trackCustomerActivity = (event: ActivityEvent, keys: { eventKey?: string; viewKey?: string; tabKey?: string } = {}) => api.post('/customer-activity/events', {
  ...event,
  event_key: keys.eventKey || createActivityKey(),
  view_key: keys.viewKey,
  tab_key: keys.tabKey,
});

export const finishCustomerPageView = (viewKey: string, tabKey: string) => {
  const base = String(api.defaults.baseURL || 'http://localhost:5000/api').replace(/\/$/, '');
  return fetch(`${base}/customer-activity/page-exit`, {
    method: 'POST', credentials: 'include', keepalive: true,
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Protection': '1' },
    body: JSON.stringify({ view_key: viewKey, tab_key: tabKey }),
  }).catch(() => undefined);
};

export const getCustomerActivity = (customerId: number | string, params: Record<string, string | number> = {}) => api.get(`/customers/${customerId}/activity`, { params });
