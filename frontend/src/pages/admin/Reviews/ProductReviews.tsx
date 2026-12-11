import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { Link, useParams } from 'react-router-dom';
import RatingStars from '../../../components/common/RatingStars';
import { createAdminReview, getManagedProductReviews, replyToReview, updateReviewStatus } from '../../../api/reviewApi';
import { resolveSofaImageUrl } from '../../../api/sofaApi';
import './Reviews.css';

type Product = { id: number; type: string; name: string; description?: string | null; model_code?: string; product_code?: string; starting_price?: string | number; price?: string | number; image_url?: string | null };
type Review = { id: number; rating: number; comment?: string | null; status: string; author_type: 'CUSTOMER' | 'ADMIN'; display_name?: string | null; reply_text?: string | null; created_at: string; CustomerId?: { full_name: string } | null; OrderId?: { order_no: string } | null };
type Toast = { kind: 'success' | 'error'; message: string } | null;
const ReviewRatingPicker = ({ rating, onChange }: { rating: number; onChange: (value: number) => void }) => (
  <div className="review-rating-picker" role="group" aria-label="Choose a rating">
    <div className="review-rating-picker-stars">
      {Array.from({ length: 5 }, (_, index) => {
        const star = index + 1;
        const fill = Math.max(0, Math.min(1, rating - index)) * 100;
        return <span className="review-rating-star review-rating-input-star" key={star}>
          <span className="review-rating-star-empty" aria-hidden="true">★</span>
          <span className="review-rating-star-fill" style={{ width: `${fill}%` }} aria-hidden="true">★</span>
          <button type="button" className="review-rating-hit review-rating-hit-half" aria-label={`Set rating to ${star - 0.5} out of 5 stars`} title={`${star - 0.5} stars`} onClick={() => onChange(star - 0.5)} />
          <button type="button" className="review-rating-hit review-rating-hit-full" aria-label={`Set rating to ${star} out of 5 stars`} title={`${star} stars`} onClick={() => onChange(star)} />
        </span>;
      })}
    </div>
    <output className="review-rating-value">{rating.toFixed(1)} / 5</output>
  </div>
);

const ProductReviews = () => {
  const { type = '', id = '' } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<Toast>(null);
  const [saving, setSaving] = useState(false);
  const [replying, setReplying] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError('');
    try {
      const response = await getManagedProductReviews(type.toUpperCase(), id);
      setProduct(response.data.data.product);
      setReviews(response.data.data.reviews || []);
    } catch (err) {
      const failure = err as AxiosError<{ message?: string }>;
      setError(failure.response?.data?.message || 'Unable to load reviews for this product.');
    } finally { if (showLoading) setLoading(false); }
  }, [id, type]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- load this product's reviews on mount.
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const submitReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!comment.trim()) return;
    setSaving(true); setToast(null);
    try {
      await createAdminReview({ product_type: type.toUpperCase(), product_id: Number(id), rating, comment: comment.trim() });
      setComment(''); setRating(5); setShowReviewForm(false);
      setToast({ kind: 'success', message: 'Review added successfully.' });
      await load(false);
    } catch (err) {
      const failure = err as AxiosError<{ message?: string }>;
      setToast({ kind: 'error', message: failure.response?.data?.message || 'Failed to submit review.' });
    } finally { setSaving(false); }
  };

  const submitReply = async (event: FormEvent, review: Review) => {
    event.preventDefault();
    if (!replyText.trim()) return;
    setSaving(true); setToast(null);
    try {
      await replyToReview(review.id, replyText.trim());
      setReplying(null); setReplyText('');
      setToast({ kind: 'success', message: review.reply_text ? 'Reply updated successfully.' : 'Reply submitted successfully.' });
      await load(false);
    } catch (err) {
      const failure = err as AxiosError<{ message?: string }>;
      setToast({ kind: 'error', message: failure.response?.data?.message || 'Failed to save reply.' });
    } finally { setSaving(false); }
  };

  const toggleVisibility = async (review: Review) => {
    const hiding = review.status !== 'HIDDEN';
    setSaving(true); setToast(null);
    try {
      await updateReviewStatus(review.id, hiding ? 'HIDDEN' : 'PUBLISHED');
      setToast({ kind: 'success', message: hiding ? 'Review hidden successfully.' : 'Review is visible to customers.' });
      await load(false);
    } catch (err) {
      const failure = err as AxiosError<{ message?: string }>;
      setToast({ kind: 'error', message: failure.response?.data?.message || 'Failed to update review visibility.' });
    } finally { setSaving(false); }
  };

  const price = Number(product?.starting_price ?? product?.price ?? 0);
  const productCode = product?.model_code || product?.product_code || '';

  return <main className="reviews reviews-detail">
    <Link className="reviews-back-link" to="/admin/reviews">← All products</Link>
    {toast && <div className={`reviews-toast is-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}><span aria-hidden="true">{toast.kind === 'success' ? '✓' : '!'}</span><p>{toast.message}</p><button onClick={() => setToast(null)} aria-label="Dismiss notification">×</button></div>}
    {error && <div className="reviews-toast is-error" role="alert"><span aria-hidden="true">!</span><p>{error}</p><button onClick={() => setError('')} aria-label="Dismiss error">×</button></div>}
    {loading ? <div className="reviews-page-state">Loading product reviews…</div> : product ? <>
      <section className="review-detail-product"><div className="review-detail-image">{product.image_url ? <img src={resolveSofaImageUrl(product.image_url)} alt={product.name} /> : <span aria-hidden="true">{type.toUpperCase() === 'SOFA' ? '▰' : '▱'}</span>}</div><div className="review-detail-copy"><span className="reviews-eyebrow">{type.toUpperCase()} · {productCode}</span><h1>{product.name}</h1>{product.description && <p>{product.description}</p>}<strong>₹{price.toLocaleString('en-IN')}</strong></div><button className="reviews-add-button" onClick={() => setShowReviewForm((current) => !current)}>{showReviewForm ? 'Cancel' : '＋ Write a review'}</button></section>
      {showReviewForm && <form className="review-create-form" onSubmit={submitReview}><div className="review-create-heading"><span className="reviews-eyebrow">STORE REVIEW</span><h2>Write a product review</h2><p>Your review will appear under a name.</p></div><fieldset className="review-rating-field"><legend>Rating</legend><ReviewRatingPicker rating={rating} onChange={setRating} /></fieldset><label className="review-create-comment">Review<textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={5000} required placeholder="Share your thoughts about this product…" /></label><button type="submit" disabled={saving || !comment.trim()}>{saving ? 'Saving…' : 'Submit review'}</button></form>}
      <section className="review-management-list"><header className="review-management-heading"><div><span className="reviews-eyebrow">PRODUCT FEEDBACK</span><h2>All reviews <span>{reviews.length}</span></h2></div><p>Hidden reviews stay here and are not shown to customers.</p></header>
        {reviews.length ? reviews.map((review) => {
          const name = review.author_type === 'ADMIN' ? review.display_name || 'Product Reviewer' : review.CustomerId?.full_name || 'Customer';
          const initials = name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
          return <article className={`review-management-card ${review.status === 'HIDDEN' ? 'is-hidden' : ''}`} key={review.id}>
            <div className="review-management-card-top"><div className="review-management-author"><span className="review-avatar">{initials}</span><div><strong>{name}</strong><small>{review.author_type === 'ADMIN' ? 'Store review' : review.OrderId ? `Verified buyer · ${review.OrderId.order_no}` : 'Customer review'}</small></div></div><div className="review-management-meta"><RatingStars rating={review.rating} className="customer-review-stars" /><span className={`review-status review-status-${review.status.toLowerCase()}`}>{review.status === 'HIDDEN' ? 'Hidden' : review.status === 'PENDING' ? 'Pending' : 'Visible'}</span></div></div>
            <p className="review-management-comment">{review.comment || 'No written feedback.'}</p>
            {review.reply_text && <div className="review-owner-reply"><span className="review-owner-avatar">O</span><div><strong>Owner</strong><p>{review.reply_text}</p></div></div>}
            <div className="review-management-actions"><button className="review-reply-button" onClick={() => { setReplying(replying === review.id ? null : review.id); setReplyText(review.reply_text || ''); }}>{review.reply_text ? 'Edit reply' : 'Reply'}</button><button className="review-visibility-button" disabled={saving} onClick={() => toggleVisibility(review)}>{review.status === 'HIDDEN' ? 'Show review' : 'Hide review'}</button></div>
            {replying === review.id && <form className="review-reply-form" onSubmit={(event) => submitReply(event, review)}><label htmlFor={`review-reply-${review.id}`}>Reply as Owner</label><textarea id={`review-reply-${review.id}`} value={replyText} onChange={(event) => setReplyText(event.target.value)} maxLength={5000} required placeholder="Write a reply…" /><div><button type="button" onClick={() => setReplying(null)}>Cancel</button><button type="submit" disabled={saving || !replyText.trim()}>{saving ? 'Saving…' : review.reply_text ? 'Update reply' : 'Submit reply'}</button></div></form>}
          </article>;
        }) : <div className="reviews-page-state">No reviews yet. Add the first product review above.</div>}
      </section>
    </> : <div className="reviews-page-state">Product not found.</div>}
  </main>;
};

export default ProductReviews;
