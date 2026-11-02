import api from './axios';
export const getReviews = () => api.get('/reviews');
export const updateReviewStatus = (id: number | string, status: string) => api.patch(`/reviews/${id}/status`, { status });
export const replyToReview = (id: number | string, reply: string) => api.post(`/reviews/${id}/reply`, { reply });
