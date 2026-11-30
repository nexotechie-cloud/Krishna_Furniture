import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { getReviews, replyToReview, updateReviewStatus } from '../../../api/reviewApi';
import './Reviews.css';

type Review = { id: number; rating: number; comment?: string; status: string; reply_text?: string; created_at: string; CustomerId?: { full_name: string }; OrderId?: { order_no: string }; SofaModelId?: { name: string }; MattressId?: { name: string } };
type Stats = { total: number; average: number; monthAverage: number; answered: number; monthTotal: number; responseRate: number };
const stars = (rating: number) => '☆ '.repeat(rating).trim();

const Reviews = () => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<Stats>({ total: 0, average: 0, monthAverage: 0, answered: 0, monthTotal: 0, responseRate: 0 });
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [replying, setReplying] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    try { const result = await getReviews(); setReviews(result.data.data || []); if (result.data.stats) setStats(result.data.stats); }
    catch (err) { const e = err as AxiosError<{ message?: string }>; setError(e.response?.data?.message || 'Unable to load reviews. Check the server connection.'); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch reviews on mount.
  useEffect(() => { load(); }, [load]);
  const visible = useMemo(() => reviews.filter((review) => (filter === 'ALL' || review.status === filter) && `${review.CustomerId?.full_name || ''} ${review.comment || ''} ${review.OrderId?.order_no || ''}`.toLowerCase().includes(search.toLowerCase())), [reviews, filter, search]);
  const changeStatus = async (review: Review) => {
    const status = review.status === 'PUBLISHED' ? 'HIDDEN' : 'PUBLISHED';
    setSaving(true); setError(''); setNotice('');
    try { await updateReviewStatus(review.id, status); setNotice(status === 'PUBLISHED' ? 'Review published.' : 'Review hidden.'); await load(); }
    catch { setError('Unable to update review status.'); }
    finally { setSaving(false); }
  };
  const sendReply = async (event: FormEvent, id: number) => {
    event.preventDefault(); if (!reply.trim()) return;
    setSaving(true); setError(''); setNotice('');
    try { await replyToReview(id, reply); setReply(''); setReplying(null); setNotice('Reply saved.'); await load(); }
    catch { setError('Unable to save reply.'); }
    finally { setSaving(false); }
  };
  return <main className="reviews">
    <header className="reviews-heading"><div><h1>Reviews &amp; feedback</h1><p>Moderate ratings and listen to customer feedback.</p></div><div className="reviews-filters"><label><span className="visually-hidden">Search reviews</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search reviews..." /></label><select aria-label="Filter reviews" value={filter} onChange={(e) => setFilter(e.target.value)}><option value="ALL">All reviews</option><option value="PENDING">Pending</option><option value="PUBLISHED">Published</option><option value="HIDDEN">Hidden</option></select></div></header>
    {(error || notice) && <div className={`reviews-alert ${error ? 'is-error' : ''}`} role="status">{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss">×</button></div>}
    <section className="review-stats" aria-label="Review summary"><article className="review-stat review-stat-rating"><strong>{stats.average.toFixed(1)}</strong><span className="review-stat-stars" aria-label={`${stats.average.toFixed(1)} out of 5`}>☆ ☆ ☆ ☆ ☆</span><small>from {stats.total.toLocaleString()} reviews</small></article><article className="review-stat"><span className="review-stat-icon">☆</span><div><small>THIS MONTH</small><strong>{stats.monthAverage.toFixed(1)}</strong><p>{stats.monthTotal} {stats.monthTotal === 1 ? 'review' : 'reviews'}</p></div></article><article className="review-stat"><span className="review-stat-icon">↗</span><div><small>RESPONSE RATE</small><strong>{stats.responseRate}%</strong><p>{stats.answered} of {stats.total} answered</p></div></article></section>
    <section className="review-list" aria-label="Customer reviews">{loading ? <p className="reviews-empty">Loading reviews…</p> : visible.length ? visible.map((review) => {
      const name = review.CustomerId?.full_name || 'Customer';
      const product = review.SofaModelId?.name || review.MattressId?.name || review.OrderId?.order_no || 'Customer review';
      return <article className="review-card" key={review.id}><div className="review-card-main"><div className="review-author"><span className="review-avatar">{name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><strong>{name}</strong><small>{review.OrderId ? `Verified buyer · ${product}` : product}</small></div></div><div className="review-card-side"><span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{stars(review.rating)}</span><span className={`review-status review-status-${review.status.toLowerCase()}`}>{review.status === 'PENDING' ? 'Pending' : review.status === 'PUBLISHED' ? 'Published' : 'Hidden'}</span></div></div>
      <p className="review-comment">“{review.comment || 'No written feedback.'}”</p>{review.reply_text && <p className="review-reply"><strong>Store reply:</strong> {review.reply_text}</p>}
      <div className="review-actions"><button className="review-reply-button" onClick={() => { setReplying(replying === review.id ? null : review.id); setReply(review.reply_text || ''); }}>{review.reply_text ? 'Edit reply' : 'Reply'}</button><button className="review-status-button" disabled={saving} onClick={() => changeStatus(review)}>{saving ? 'Saving…' : review.status === 'PUBLISHED' ? 'Hide' : 'Publish'}</button></div>
      {replying === review.id && <form className="review-reply-form" onSubmit={(event) => sendReply(event, review.id)}><label htmlFor={`reply-${review.id}`}>Reply to {name}</label><textarea id={`reply-${review.id}`} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a thoughtful response..." required /><div><button type="button" onClick={() => setReplying(null)}>Cancel</button><button type="submit" disabled={saving || !reply.trim()}>{saving ? 'Saving…' : 'Save reply'}</button></div></form>}</article>;
    }) : <p className="reviews-empty">No reviews match your filters.</p>}</section>
  </main>;
};

export default Reviews;
