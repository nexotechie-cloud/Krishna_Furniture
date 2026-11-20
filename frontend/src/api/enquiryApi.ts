import api from './axios';

export const getEnquiries = () => api.get('/enquiries');
export const getEnquiry = (id: number | string) => api.get(`/enquiries/${id}`);
export const sendEnquiryQuotation = (id: number | string, payload: { amount: number; message: string }, images: File[] = []) => {
  const form = new FormData();
  form.append('amount', String(payload.amount));
  form.append('message', payload.message);
  images.forEach((image) => form.append('images', image));
  return api.post(`/enquiries/${id}/quotations`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
};
export const retryQuotationWhatsApp = (enquiryId: number | string, quotationId: number | string) => api.post(`/enquiries/${enquiryId}/quotations/${quotationId}/whatsapp`);
export const updateEnquiryStatus = (id: number | string, status: string) => api.patch(`/enquiries/${id}/status`, { status });
export const addEnquiryMessage = (id: number | string, message: string) => api.post(`/enquiries/${id}/messages`, { message });
export const uploadEnquiryImages = (id: number | string, files: File[]) => {
  const form = new FormData();
  files.forEach((file) => form.append('images', file));
  return api.post(`/enquiries/${id}/attachments`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
};
export const resolveEnquiryImageUrl = (imageUrl?: string | null) => {
  if (!imageUrl) return '';
  if (/^https?:/i.test(imageUrl)) return imageUrl;
  const apiBase = String(api.defaults.baseURL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');
  return `${apiBase}${imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`}`;
};
