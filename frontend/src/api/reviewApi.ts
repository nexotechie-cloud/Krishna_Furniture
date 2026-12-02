import api from './axios';
export const getReviews = () => api.get('/reviews');
export const updateReviewStatus = (id: number | string, status: string) => api.patch(`/reviews/${id}/status`, { status });
export const replyToReview = (id: number | string, reply: string) => api.post(`/reviews/${id}/reply`, { reply });
export const createAdminReview = (payload: { product_type: string; product_id: number; rating: number; comment: string }) => api.post('/reviews', payload);
export const getProductReviews = (productType: string, productId: number | string) => api.get(`/reviews/product/${productType}/${productId}`);
export const getManagedProductReviews = (productType: string, productId: number | string) => api.get(`/reviews/product/${productType}/${productId}/manage`);
