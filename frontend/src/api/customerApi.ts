import api from './axios';
export const getCustomers = (search = '') => api.get('/customers', { params: search ? { search } : {} });
export const getCustomer = (id: number | string) => api.get(`/customers/${id}`);
