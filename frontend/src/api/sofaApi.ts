import api from './axios';

export type SofaPayload = {
  name: string;
  sofa_type: string;
  starting_price: number;
  description: string;
  status: string;
};

export const getSofas = (params: { search?: string; status?: string } = {}) => api.get('/sofas', { params });
const createMultipart = (payload: SofaPayload, imageFile?: File | null, imageUrl = '') => {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => form.append(key, String(value)));
  if (imageFile) form.append('image', imageFile);
  if (imageUrl.trim()) form.append('image_url', imageUrl.trim());
  return form;
};

export const createSofa = (payload: SofaPayload, imageFile?: File | null, imageUrl?: string) =>
  api.post('/sofas', createMultipart(payload, imageFile, imageUrl), { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateSofa = (id: number | string, payload: SofaPayload, imageFile?: File | null, imageUrl?: string) =>
  api.put(`/sofas/${id}`, createMultipart(payload, imageFile, imageUrl), { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateSofaStatus = (id: number | string, status: string) => api.patch(`/sofas/${id}/status`, { status });
export const archiveSofa = (id: number | string) => api.delete(`/sofas/${id}`);

export const resolveSofaImageUrl = (imageUrl?: string | null) => {
  if (!imageUrl) return '';
  if (/^(https?:|blob:|data:)/i.test(imageUrl)) return imageUrl;
  const apiBase = String(api.defaults.baseURL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
  return `${apiBase}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
};
