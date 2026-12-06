import api from './axios';

export type OrderFilters = {
  search?: string; product_type?: string; status?: string; payment_status?: string;
  delivery_status?: string; production_stage?: string; from_date?: string; to_date?: string;
  sort?: string; page?: number; page_size?: number;
};

export const getOrders = (filters: OrderFilters) => api.get('/orders', { params: filters });
export const getMyOrders = () => api.get('/orders/mine');
export const getOrder = (id: number | string) => api.get(`/orders/${id}`);
export const updateOrder = (id: number | string, payload: { order_status: string; expected_delivery_date?: string; cancel_reason?: string }) => api.patch(`/orders/${id}`, payload);
export const updateOrderDelivery = (id: number | string, payload: Record<string, string>) => api.patch(`/orders/${id}/delivery`, payload);
export const updateOrderProduction = (id: number | string, productionOrderId: number | string, payload: Record<string, string>) => api.patch(`/orders/${id}/production/${productionOrderId}`, payload);
