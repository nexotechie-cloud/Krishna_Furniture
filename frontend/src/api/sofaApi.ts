import api from './axios';

export type SofaPayload = {
  name: string;
  sofa_type: string;
  variant_id: number;
  size_id: number;
  starting_price: number | string;
  description: string;
  status: string;
  stock_status: string;
  color_ids: number[];
  color_variants: { color_id: number; price: number | string; stock_status: string; status: string; images: File[] }[];
};

export const getSofas = (params: { search?: string; status?: string } = {}) => api.get('/sofas', { params });
export const getSofaColors = () => api.get('/sofas/colors');
export const getSofaVariants = () => api.get('/variants', { params: { product_type: 'SOFA', status: 'active' } });
export const getSofaSizes = () => api.get('/sizes', { params: { product_type: 'SOFA', status: 'active' } });
const createMultipart = (payload: SofaPayload, imageFiles: File[] = [], imageUrl = '', removeImageIds: number[] = []) => {
  const form = new FormData();
  Object.entries(payload).forEach(([key, value]) => {
    if (key === 'color_variants') {
      const variants = value as SofaPayload['color_variants'];
      form.append('color_variants', JSON.stringify(variants.map(({ color_id, price, stock_status, status }) => ({ color_id, price, stock_status, status }))));
      variants.forEach((variant) => variant.images.forEach((image) => form.append(`color_image_${variant.color_id}`, image)));
    } else if (key !== 'color_ids') form.append(key, String(value));
  });
  form.set('color_ids', JSON.stringify(payload.color_ids));
  imageFiles.forEach((image) => form.append('image', image));
  if (imageUrl.trim()) form.append('image_url', imageUrl.trim());
  if (removeImageIds.length) form.append('remove_image_ids', JSON.stringify(removeImageIds));
  return form;
};

export const createSofa = (payload: SofaPayload, imageFiles?: File[], imageUrl?: string) =>
  api.post('/sofas', createMultipart(payload, imageFiles, imageUrl), { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateSofa = (id: number | string, payload: SofaPayload, imageFiles?: File[], imageUrl?: string, removeImageIds?: number[]) =>
  api.put(`/sofas/${id}`, createMultipart(payload, imageFiles, imageUrl, removeImageIds), { headers: { 'Content-Type': 'multipart/form-data' } });
export const updateSofaStatus = (id: number | string, status: string) => api.patch(`/sofas/${id}/status`, { status });
export const archiveSofa = (id: number | string) => api.delete(`/sofas/${id}`);

export const resolveSofaImageUrl = (imageUrl?: string | null) => {
  if (!imageUrl) return '';
  if (/^(https?:|blob:|data:)/i.test(imageUrl)) return imageUrl;
  const apiBase = String(api.defaults.baseURL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
  return `${apiBase}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
};
