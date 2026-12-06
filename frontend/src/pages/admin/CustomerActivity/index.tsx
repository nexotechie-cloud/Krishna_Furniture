import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AxiosError } from 'axios';
import { getCustomerActivity } from '../../../api/customerActivityApi';
import { resolveSofaImageUrl } from '../../../api/sofaApi';
import './CustomerActivity.css';

type Customer = { id: number; full_name: string; email: string; phone?: string | null; created_at: string; last_login_at?: string | null };
type Activity = { id: number; activity_type: string; description: string; page_name?: string | null; page_url?: string | null; next_page_url?: string | null; product_type?: string | null; product_id?: number | null; product_name?: string | null; product_image_url?: string | null; occurred_at: string; ended_at?: string | null; duration_seconds?: number | null; activity_session_id?: number | null; details?: Record<string, unknown> | string | null };
type Session = { id: number; session_key: string; started_at: string; ended_at?: string | null };
type HistoryData = { customer: Customer; activities: Activity[]; products: Array<{ product_id: number; product_name: string; product_type: string; views: number }>; sessions: Session[]; summary: { total_activities: number; products_viewed: number; pages_visited: number; total_sessions: number; total_time_seconds: number; cart_wishlist_interactions: number; total_orders: number; reviews_submitted: number }; pagination: { page: number; page_size: number; total: number; pages: number } };
type Filters = { from_date: string; to_date: string; activity_type: string; product_id: string; product_type: string; session_id: string; search: string };
const initialFilters: Filters = { from_date: '', to_date: '', activity_type: '', product_id: '', product_type: '', session_id: '', search: '' };
const typeLabels: Record<string, string> = { CUSTOMER_REGISTERED: 'Registration', LOGIN: 'Login', LOGIN_FAILED: 'Failed login', LOGOUT: 'Logout', PAGE_VIEW: 'Page visit', PRODUCT_VIEW: 'Product view', ADD_TO_CART: 'Added to cart', REMOVE_FROM_CART: 'Removed from cart', WISHLIST_ADD: 'Added to wishlist', WISHLIST_REMOVE: 'Removed from wishlist', BUY_NOW: 'Buy now', CHECKOUT_STARTED: 'Checkout started', ORDER_COMPLETED: 'Order completed', ORDER_CANCELLED: 'Order cancelled', REVIEW_SUBMITTED: 'Review submitted', REVIEW_UPDATED: 'Review updated', REVIEW_DELETED: 'Review deleted', ENQUIRY_SUBMITTED: 'Enquiry submitted', FEATURE_INTERACTION: 'Feature interaction' };
const dateTime = (value?: string | null) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' }).format(new Date(value)) : '—';
const duration = (value?: number | null) => {
  if (value == null) return '—';
  const seconds = Math.max(0, Math.floor(value));
  const hours = Math.floor(seconds / 3600); const minutes = Math.floor((seconds % 3600) / 60); const remainder = seconds % 60;
  return hours ? `${hours}h ${minutes}m` : minutes ? `${minutes}m ${remainder}s` : `${remainder}s`;
};
const initials = (name: string) => name.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase();
const detailEntries = (details: Activity['details']): Array<[string, unknown]> => {
  if (!details) return [];
  let parsed: unknown = details;
  if (typeof details === 'string') {
    try { parsed = JSON.parse(details); } catch { return []; }
  }
  return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
    ? Object.entries(parsed as Record<string, unknown>)
    : [];
};

const CustomerActivity = () => {
  const { id = '' } = useParams();
  const [data, setData] = useState<HistoryData | null>(null);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params: Record<string, string | number> = { page, page_size: 25, timezone_offset_minutes: new Date().getTimezoneOffset() };
      Object.entries(filters).forEach(([key, value]) => { if (value) params[key] = value; });
      const response = await getCustomerActivity(id, params);
      setData(response.data.data);
    } catch (err) {
      const failure = err as AxiosError<{ message?: string }>;
      setError(failure.response?.data?.message || 'Unable to load this customer’s activity history.');
    } finally { setLoading(false); }
  }, [filters, id, page]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch activity after customer/filter changes.
  useEffect(() => { load(); }, [load]);

  const setFilter = (key: keyof Filters, value: string) => {
    if (key === 'product_id') {
      const [productType = '', productId = ''] = value.split(':');
      setFilters((current) => ({ ...current, product_id: productId, product_type: productType }));
    } else setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };
  const totalTime = useMemo(() => duration(data?.summary.total_time_seconds), [data?.summary.total_time_seconds]);
  const sessionNumbers = useMemo(() => {
    const ordered = [...(data?.sessions || [])].sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime());
    return new Map(ordered.map((session, index) => [session.id, index + 1]));
  }, [data?.sessions]);
  const cards = data ? [
    { icon: '◷', label: 'Total activities', value: data.summary.total_activities.toLocaleString() },
    { icon: '▰', label: 'Products viewed', value: data.summary.products_viewed.toLocaleString() },
    { icon: '⌑', label: 'Pages visited', value: data.summary.pages_visited.toLocaleString() },
    { icon: '◉', label: 'Sessions', value: data.summary.total_sessions.toLocaleString() },
    { icon: '◷', label: 'Time on website', value: totalTime },
    { icon: '♡', label: 'Cart & wishlist', value: data.summary.cart_wishlist_interactions.toLocaleString() },
    { icon: '▣', label: 'Orders', value: data.summary.total_orders.toLocaleString() },
    { icon: '☆', label: 'Reviews', value: data.summary.reviews_submitted.toLocaleString() },
  ] : [];

  return <main className="customer-activity-page">
    <Link className="activity-back" to="/admin/customers">← Customers</Link>
    {error && <div className="activity-alert" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
    {data && <>
      <header className="activity-customer-header"><span className="activity-customer-avatar">{initials(data.customer.full_name)}</span><div className="activity-customer-main"><span className="activity-eyebrow">CUSTOMER JOURNEY</span><h1>{data.customer.full_name}</h1><p>{data.customer.email}{data.customer.phone ? ` · ${data.customer.phone}` : ''}</p></div><div className="activity-customer-id"><small>Customer ID</small><strong>#{data.customer.id}</strong></div></header>
      <section className="activity-profile-strip"><div><small>Registered</small><strong>{dateTime(data.customer.created_at)}</strong></div><div><small>Last login</small><strong>{dateTime(data.customer.last_login_at)}</strong></div><div><small>Total sessions</small><strong>{data.summary.total_sessions}</strong></div><div><small>Total time spent</small><strong>{totalTime}</strong></div></section>
      <section className="activity-summary-grid" aria-label="Activity summary">{cards.map((card) => <article className="activity-summary-card" key={card.label}><span>{card.icon}</span><div><small>{card.label}</small><strong>{card.value}</strong></div></article>)}</section>
      <section className="activity-history-panel"><header className="activity-panel-heading"><div><span className="activity-eyebrow">COMPLETE TIMELINE</span><h2>Activity history</h2></div><span>{data.pagination.total.toLocaleString()} events</span></header>
        <div className="activity-filters"><label>From<input type="date" value={filters.from_date} onChange={(event) => setFilter('from_date', event.target.value)} /></label><label>To<input type="date" value={filters.to_date} onChange={(event) => setFilter('to_date', event.target.value)} /></label><label>Activity type<select value={filters.activity_type} onChange={(event) => setFilter('activity_type', event.target.value)}><option value="">All activities</option>{Object.entries(typeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Product<select value={filters.product_id ? `${filters.product_type}:${filters.product_id}` : ''} onChange={(event) => setFilter('product_id', event.target.value)}><option value="">All products</option>{data.products.map((product) => <option key={`${product.product_type}:${product.product_id}`} value={`${product.product_type}:${product.product_id}`}>{product.product_name} · {product.views} views</option>)}</select></label><label>Session<select value={filters.session_id} onChange={(event) => setFilter('session_id', event.target.value)}><option value="">All sessions</option>{data.sessions.map((session) => <option key={session.id} value={session.id}>Session {sessionNumbers.get(session.id)} · {dateTime(session.started_at)}</option>)}</select></label><label className="activity-search">Search<input value={filters.search} onChange={(event) => setFilter('search', event.target.value)} placeholder="Search activity…" /></label><button type="button" className="activity-clear-filters" onClick={() => { setFilters(initialFilters); setPage(1); }}>Clear filters</button></div>
        {loading ? <p className="activity-empty">Loading activity…</p> : data.activities.length ? <div className="activity-timeline">{data.activities.map((activity) => <article className="activity-entry" key={activity.id}><span className={`activity-entry-dot activity-dot-${activity.activity_type.toLowerCase()}`} /><div className="activity-entry-card"><div className="activity-entry-header"><div><span className="activity-type-label">{typeLabels[activity.activity_type] || activity.activity_type.replaceAll('_', ' ')}</span><h3>{activity.description}</h3></div><time>{dateTime(activity.occurred_at)}</time></div>
          {(activity.product_name || activity.page_name || activity.page_url) && <div className="activity-related">{activity.product_image_url && <img src={resolveSofaImageUrl(activity.product_image_url)} alt="" />}{activity.product_name && <strong>{activity.product_name}</strong>}{activity.product_type && <small>{activity.product_type}</small>}{activity.page_name && <span>{activity.page_name}</span>}{activity.page_url && <code>{activity.page_url}</code>}</div>}
          <div className="activity-entry-footer">{activity.activity_session_id && <span>Session <strong>#{sessionNumbers.get(activity.activity_session_id) || 'Unknown'}</strong></span>}{activity.ended_at && <span>Left <strong>{dateTime(activity.ended_at)}</strong></span>}{activity.duration_seconds != null && <span>Duration <strong>{duration(activity.duration_seconds)}</strong></span>}{activity.next_page_url && <span>Next page <code>{activity.next_page_url}</code></span>}{detailEntries(activity.details).map(([key, value]) => <span key={key}>{key.replaceAll('_', ' ')} <strong>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</strong></span>)}</div>
        </div></article>)}</div> : <p className="activity-empty">No activity matches these filters.</p>}
        {data.pagination.pages > 1 && <footer className="activity-pagination"><span>Page {data.pagination.page} of {data.pagination.pages}</span><div><button disabled={page <= 1 || loading} onClick={() => setPage((current) => current - 1)}>Previous</button><button disabled={page >= data.pagination.pages || loading} onClick={() => setPage((current) => current + 1)}>Next</button></div></footer>}
      </section>
    </>}
    {!data && !loading && !error && <p className="activity-empty">Customer activity is not available.</p>}
  </main>;
};

export default CustomerActivity;
