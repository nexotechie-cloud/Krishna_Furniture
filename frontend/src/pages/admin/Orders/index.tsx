import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { getOrder, getOrders, updateOrder, updateOrderDelivery, updateOrderProduction } from '../../../api/orderApi';
import type { OrderFilters } from '../../../api/orderApi';
import OrderWorkflow from './OrderWorkflow';
import './Orders.css';

type OrderItem = { id: number; product_type: string; product_name: string; sku: string; quantity: number; unit_price: string; line_total: string; variant_name?: string; quality_name?: string; size_name?: string; ProductionOrders?: ProductionJob[] };
type ProductionJob = { id: number; status: string; priority: string; production_stage_id: number; expected_completion_date: string; notes?: string; ProductionStageId?: { id: number; name: string } };
type Order = { id: number; order_no: string; order_date: string; subtotal: string; total_amount: string; advance_paid: string; balance_due: string; payment_status: string; order_status: string; expected_delivery_date?: string; cancel_reason?: string; CustomerId?: { full_name: string; email: string; phone?: string }; ShippingAddressId?: { line1: string; line2?: string; city: string; state: string; pincode: string }; Items?: OrderItem[]; Payments?: Array<{ id: number; payment_type: string; amount: string; method: string; status: string; paid_at?: string }>; Deliveries?: Array<{ id: number; status: string; scheduled_date?: string; carrier_name?: string; vehicle_no?: string; received_by?: string; remarks?: string }>; StatusHistory?: Array<{ from_status?: string; to_status: string; remarks?: string; changed_at: string }> };
type Stage = { id: number; name: string; sequence_no: number };
type Summary = { total: number; NEW: number; AWAITING_ADVANCE: number; IN_PRODUCTION: number; READY_FOR_DISPATCH: number; DELIVERED: number; CANCELLED: number };
type ModalMode = 'view' | 'update' | 'delivery' | 'production';
type Workflow = { orderId: number; screen: 'view' | 'production' | 'delivery' };

const emptySummary: Summary = { total: 0, NEW: 0, AWAITING_ADVANCE: 0, IN_PRODUCTION: 0, READY_FOR_DISPATCH: 0, DELIVERED: 0, CANCELLED: 0 };
const statusNames: Record<string, string> = { NEW: 'New', AWAITING_ADVANCE: 'Awaiting Advance', CONFIRMED: 'Confirmed', IN_PRODUCTION: 'In Production', READY_FOR_DISPATCH: 'Ready for Dispatch', DISPATCHED: 'Dispatched', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' };
const paymentNames: Record<string, string> = { PENDING: 'Pending', PARTIAL: 'Partially Paid', PAID: 'Paid', REFUNDED: 'Refunded' };
const deliveryNames: Record<string, string> = { NOT_SCHEDULED: 'Not scheduled', SCHEDULED: 'Scheduled', READY_FOR_DISPATCH: 'Ready for dispatch', DISPATCHED: 'Dispatched', IN_TRANSIT: 'In transit', OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered', FAILED: 'Failed' };
const statusOptions = Object.entries(statusNames);
const deliveryOptions = Object.entries(deliveryNames);
const money = (amount?: string | number) => `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const label = (value: string) => value.replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
const formatDate = (date?: string) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const summaryCards: Array<{ key: keyof Summary; title: string; caption: string; icon: string; filter: string }> = [
  { key: 'total', title: 'Total Orders', caption: 'Across all orders', icon: '▣', filter: 'ALL' },
  { key: 'NEW', title: 'New Orders', caption: 'Needs review', icon: '⊕', filter: 'NEW' },
  { key: 'AWAITING_ADVANCE', title: 'Awaiting Advance', caption: 'Payment pending', icon: '▱', filter: 'AWAITING_ADVANCE' },
  { key: 'IN_PRODUCTION', title: 'In Production', caption: 'Workshop active', icon: '⌁', filter: 'IN_PRODUCTION' },
  { key: 'READY_FOR_DISPATCH', title: 'Ready for Dispatch', caption: 'Ready to ship', icon: '▰', filter: 'READY_FOR_DISPATCH' },
  { key: 'DELIVERED', title: 'Delivered', caption: 'Fulfilled orders', icon: '✓', filter: 'DELIVERED' },
  { key: 'CANCELLED', title: 'Cancelled', caption: 'Closed orders', icon: '⊗', filter: 'CANCELLED' }
];

const Orders = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [stages, setStages] = useState<Stage[]>([]);
  const [pagination, setPagination] = useState({ page: 1, page_size: 5, total: 0, pages: 0 });
  const [filters, setFilters] = useState<OrderFilters>({ product_type: '', status: '', payment_status: '', delivery_status: '', production_stage: '', from_date: '', to_date: '', sort: 'newest', page: 1, page_size: 5, search: '' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<ModalMode | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [orderStatus, setOrderStatus] = useState('NEW');
  const [expectedDelivery, setExpectedDelivery] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [deliveryForm, setDeliveryForm] = useState({ status: 'NOT_SCHEDULED', scheduled_date: '', carrier_name: '', vehicle_no: '', received_by: '', remarks: '' });
  const [productionForms, setProductionForms] = useState<Record<number, { status: string; production_stage_id: string; expected_completion_date: string; notes: string }>>({});
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const latestListRequest = useRef(0);

  const loadOrders = useCallback(async () => {
    const requestId = ++latestListRequest.current;
    setLoading(true); setError('');
    try {
      const response = await getOrders(filters);
      if (requestId !== latestListRequest.current) return;
      setOrders(response.data.data || []); setSummary(response.data.summary || emptySummary); setStages(response.data.stages || []); setPagination(response.data.pagination || { page: 1, page_size: 5, total: 0, pages: 0 });
    } catch (err) {
      if (requestId !== latestListRequest.current) return;
      setOrders([]); setSummary(emptySummary); setPagination({ page: 1, page_size: 5, total: 0, pages: 0 });
      const apiError = err as AxiosError<{ message?: string }>;
      setError(apiError.response?.data?.message || 'Unable to load orders. Check the server connection.');
    } finally { if (requestId === latestListRequest.current) setLoading(false); }
  }, [filters]);
  useEffect(() => { const timer = window.setTimeout(loadOrders, filters.search ? 250 : 0); return () => window.clearTimeout(timer); }, [loadOrders, filters.search]);

  const setFilter = (key: keyof OrderFilters, value: string | number) => setFilters((current) => ({ ...current, [key]: value, page: 1 }));
  const clearFilters = () => setFilters({ product_type: '', status: '', payment_status: '', delivery_status: '', production_stage: '', from_date: '', to_date: '', sort: 'newest', page: 1, page_size: 5, search: '' });
  const activeFilterCount = useMemo(() => Object.entries(filters).filter(([key, value]) => !['page', 'page_size', 'sort', 'search'].includes(key) && Boolean(value)).length, [filters]);

  const openOrderAction = async (order: Order, mode: ModalMode) => {
    setError(''); setNotice('');
    try {
      const response = await getOrder(order.id);
      const detail: Order = response.data.data;
      setSelected(detail); setModal(mode);
      setOrderStatus(detail.order_status); setExpectedDelivery(detail.expected_delivery_date?.slice(0, 10) || ''); setCancelReason(detail.cancel_reason || '');
      const delivery = detail.Deliveries?.[0];
      setDeliveryForm({ status: delivery?.status || 'NOT_SCHEDULED', scheduled_date: delivery?.scheduled_date?.slice(0, 10) || '', carrier_name: delivery?.carrier_name || '', vehicle_no: delivery?.vehicle_no || '', received_by: delivery?.received_by || '', remarks: delivery?.remarks || '' });
      const forms: typeof productionForms = {};
      detail.Items?.forEach((item) => item.ProductionOrders?.forEach((job) => { forms[job.id] = { status: job.status, production_stage_id: String(job.production_stage_id), expected_completion_date: job.expected_completion_date?.slice(0, 10) || '', notes: job.notes || '' }; }));
      setProductionForms(forms);
    } catch { setError('Unable to load order details.'); }
  };

  const closeModal = () => { if (!saving) { setModal(null); setSelected(null); } };
  const handleUpdateOrder = async (event: FormEvent) => {
    event.preventDefault(); if (!selected) return;
    setSaving(true); setError(''); setNotice('');
    try { await updateOrder(selected.id, { order_status: orderStatus, expected_delivery_date: expectedDelivery, cancel_reason: cancelReason }); setModal(null); setNotice(`${selected.order_no} updated.`); await loadOrders(); }
    catch (err) { const apiError = err as AxiosError<{ message?: string }>; setError(apiError.response?.data?.message || 'Unable to update order.'); }
    finally { setSaving(false); }
  };
  const handleDelivery = async (event: FormEvent) => {
    event.preventDefault(); if (!selected) return;
    setSaving(true); setError(''); setNotice('');
    try { await updateOrderDelivery(selected.id, deliveryForm); setModal(null); setNotice(`Delivery updated for ${selected.order_no}.`); await loadOrders(); }
    catch (err) { const apiError = err as AxiosError<{ message?: string }>; setError(apiError.response?.data?.message || 'Unable to update delivery.'); }
    finally { setSaving(false); }
  };
  const handleProduction = async (event: FormEvent, job: ProductionJob) => {
    event.preventDefault(); if (!selected) return;
    setSaving(true); setError(''); setNotice('');
    try { await updateOrderProduction(selected.id, job.id, productionForms[job.id]); setNotice(`Production updated for ${selected.order_no}.`); await openOrderAction({ ...selected }, 'production'); await loadOrders(); }
    catch (err) { const apiError = err as AxiosError<{ message?: string }>; setError(apiError.response?.data?.message || 'Unable to update production.'); }
    finally { setSaving(false); }
  };
  const updateJobForm = (id: number, key: string, value: string) => setProductionForms((current) => ({ ...current, [id]: { ...current[id], [key]: value } }));

  if (workflow) return <OrderWorkflow orderId={workflow.orderId} initialScreen={workflow.screen} stages={stages} onBack={() => setWorkflow(null)} onChanged={loadOrders} />;

  return <main className="orders">
    <header className="orders-heading"><div><h1>Order Management</h1><p>Manage orders, payments, production and customer deliveries in one place.</p></div><span className="orders-data-badge"><i /> Live data</span></header>
    {(error || notice) && <div className={`orders-alert ${error ? 'is-error' : ''}`} role="status">{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss">×</button></div>}
    <section className="orders-summary" aria-label="Order summaries">{summaryCards.map((card) => <button key={card.key} className={`orders-summary-card ${filters.status === card.filter || (card.filter === 'ALL' && !filters.status) ? 'is-current' : ''}`} onClick={() => setFilter('status', card.filter === 'ALL' ? '' : card.filter)}><span className="orders-summary-icon">{card.icon}</span><span className="orders-summary-title">{card.title}</span><strong>{summary[card.key].toLocaleString()}</strong><span className="orders-summary-footer">{card.caption}<b>View</b></span></button>)}</section>

    <section className="orders-panel"><div className="orders-panel-heading"><div><h2>{filters.status ? statusNames[filters.status] || 'Orders' : 'All Orders'}</h2><p>{pagination.total.toLocaleString()} orders match your current filters</p></div><div className="orders-search-actions"><label className="orders-search"><span aria-hidden="true">⌕</span><input value={filters.search || ''} onChange={(e) => setFilter('search', e.target.value)} placeholder="Search order, customer, mobile..." aria-label="Search orders" /></label><button className="orders-clear-button" onClick={clearFilters}>Clear filters{activeFilterCount ? ` (${activeFilterCount})` : ''}</button></div></div>
      <div className="orders-filters"><label>Product type<select value={filters.product_type || ''} onChange={(e) => setFilter('product_type', e.target.value)}><option value="">All</option><option value="SOFA">Sofa</option><option value="MATTRESS">Mattress</option></select></label><label>Order status<select value={filters.status || ''} onChange={(e) => setFilter('status', e.target.value)}><option value="">All</option>{statusOptions.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><label>Payment status<select value={filters.payment_status || ''} onChange={(e) => setFilter('payment_status', e.target.value)}><option value="">All</option>{Object.entries(paymentNames).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><label>Production stage<select value={filters.production_stage || ''} onChange={(e) => setFilter('production_stage', e.target.value)}><option value="">All</option>{stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}</select></label><label>Delivery status<select value={filters.delivery_status || ''} onChange={(e) => setFilter('delivery_status', e.target.value)}><option value="">All</option>{deliveryOptions.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><label>From date<input type="date" value={filters.from_date || ''} onChange={(e) => setFilter('from_date', e.target.value)} /></label><label>To date<input type="date" value={filters.to_date || ''} onChange={(e) => setFilter('to_date', e.target.value)} /></label><label>Sort by<select value={filters.sort || 'newest'} onChange={(e) => setFilter('sort', e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest amount</option><option value="lowest">Lowest amount</option></select></label></div>
      <div className="orders-table-wrap"><table className="orders-table"><thead><tr><th>Order / Date</th><th>Customer</th><th>Product</th><th>Amount</th><th>Advance / Balance</th><th>Payment</th><th>Order status</th><th>Expected delivery</th><th>Actions</th></tr></thead><tbody>{loading ? <tr><td colSpan={9} className="orders-table-empty">Loading orders…</td></tr> : orders.length ? orders.map((order) => {
        const item = order.Items?.[0]; const delivery = order.Deliveries?.[0];
        return <tr key={order.id}><td><strong className="order-number">{order.order_no}</strong><small>{formatDate(order.order_date)}</small></td><td><strong>{order.CustomerId?.full_name || 'Customer'}</strong><small>{order.CustomerId?.phone || order.CustomerId?.email || '—'}</small></td><td><strong>{item?.product_name || '—'}</strong><small>{item ? `${label(item.product_type)} · Qty ${item.quantity} · ${item.sku}` : 'No items'}</small></td><td><strong>{money(order.total_amount)}</strong></td><td><strong>{money(order.advance_paid)}</strong><small>Due {money(order.balance_due)}</small></td><td><span className={`order-pill payment-${order.payment_status.toLowerCase()}`}>{paymentNames[order.payment_status] || label(order.payment_status)}</span></td><td><span className={`order-pill status-${order.order_status.toLowerCase()}`}>{statusNames[order.order_status] || label(order.order_status)}</span></td><td>{formatDate(order.expected_delivery_date || delivery?.scheduled_date)}</td><td><div className="orders-row-actions"><button onClick={() => setWorkflow({ orderId: order.id, screen: 'view' })}>View</button><button onClick={() => setWorkflow({ orderId: order.id, screen: 'production' })}>Production</button><button onClick={() => setWorkflow({ orderId: order.id, screen: 'delivery' })}>Delivery</button><button onClick={() => openOrderAction(order, 'update')}>Update</button></div></td></tr>;
      }) : <tr><td colSpan={9} className="orders-table-empty">No orders match the selected filters.</td></tr>}</tbody></table></div>
      <footer className="orders-pagination"><span>Showing {pagination.total ? (pagination.page - 1) * pagination.page_size + 1 : 0}–{Math.min(pagination.page * pagination.page_size, pagination.total)} of {pagination.total} orders</span><div><label>Rows<select value={pagination.page_size} onChange={(e) => setFilter('page_size', Number(e.target.value))}><option value={5}>5</option><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select></label><button disabled={pagination.page <= 1 || loading} onClick={() => setFilter('page', pagination.page - 1)}>Previous</button><span>{pagination.pages ? `${pagination.page} / ${pagination.pages}` : '0 / 0'}</span><button disabled={pagination.page >= pagination.pages || loading} onClick={() => setFilter('page', pagination.page + 1)}>Next</button></div></footer>
    </section>

    {modal && selected && <div className="order-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><section className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-modal-title"><button className="order-modal-close" type="button" onClick={closeModal} aria-label="Close">×</button><p className="order-modal-eyebrow">ORDER {selected.order_no}</p><h2 id="order-modal-title">{modal === 'view' ? 'Order details' : modal === 'update' ? 'Update order' : modal === 'delivery' ? 'Delivery details' : 'Production tracking'}</h2>
      {error && <div className="orders-modal-error" role="alert">{error}</div>}
      {modal === 'view' && <div className="order-detail-content"><div className="order-detail-grid"><div><small>Customer</small><strong>{selected.CustomerId?.full_name || 'Customer'}</strong><span>{selected.CustomerId?.email || ''}</span><span>{selected.CustomerId?.phone || ''}</span></div><div><small>Order date</small><strong>{formatDate(selected.order_date)}</strong><span>{statusNames[selected.order_status]}</span></div><div><small>Shipping address</small><strong>{selected.ShippingAddressId?.line1 || 'Address not provided'}</strong><span>{[selected.ShippingAddressId?.line2, selected.ShippingAddressId?.city, selected.ShippingAddressId?.state, selected.ShippingAddressId?.pincode].filter(Boolean).join(', ')}</span></div><div><small>Order total</small><strong>{money(selected.total_amount)}</strong><span>Advance {money(selected.advance_paid)} · Balance {money(selected.balance_due)}</span></div></div><h3>Items</h3>{selected.Items?.map((item) => <div className="order-modal-item" key={item.id}><span><strong>{item.product_name}</strong><small>{item.sku} · Qty {item.quantity}{item.variant_name ? ` · ${item.variant_name}` : ''}</small></span><strong>{money(item.line_total)}</strong></div>)}<h3>Payments</h3>{selected.Payments?.length ? selected.Payments.map((payment) => <div className="order-modal-item" key={payment.id}><span><strong>{label(payment.payment_type)} · {label(payment.method)}</strong><small>{payment.status}{payment.paid_at ? ` · ${formatDate(payment.paid_at)}` : ''}</small></span><strong>{money(payment.amount)}</strong></div>) : <p className="orders-modal-muted">No payment entries.</p>}<button className="order-modal-primary" onClick={closeModal}>Done</button></div>}
      {modal === 'update' && <form className="order-workflow-form" onSubmit={handleUpdateOrder}><label>Order status<select value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)}>{statusOptions.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><label>Expected delivery date<input type="date" value={expectedDelivery} onChange={(e) => setExpectedDelivery(e.target.value)} /></label>{orderStatus === 'CANCELLED' && <label className="order-full-field">Cancellation reason<textarea value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} maxLength={255} /></label>}<button className="order-modal-primary order-full-field" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></form>}
      {modal === 'delivery' && <form className="order-workflow-form" onSubmit={handleDelivery}><label>Delivery status<select value={deliveryForm.status} onChange={(e) => setDeliveryForm({ ...deliveryForm, status: e.target.value })}>{deliveryOptions.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></label><label>Scheduled date<input type="date" value={deliveryForm.scheduled_date} onChange={(e) => setDeliveryForm({ ...deliveryForm, scheduled_date: e.target.value })} /></label><label>Carrier name<input value={deliveryForm.carrier_name} onChange={(e) => setDeliveryForm({ ...deliveryForm, carrier_name: e.target.value })} maxLength={100} /></label><label>Vehicle number<input value={deliveryForm.vehicle_no} onChange={(e) => setDeliveryForm({ ...deliveryForm, vehicle_no: e.target.value })} maxLength={20} /></label><label>Received by<input value={deliveryForm.received_by} onChange={(e) => setDeliveryForm({ ...deliveryForm, received_by: e.target.value })} maxLength={100} /></label><label>Remarks<input value={deliveryForm.remarks} onChange={(e) => setDeliveryForm({ ...deliveryForm, remarks: e.target.value })} maxLength={255} /></label><button className="order-modal-primary order-full-field" disabled={saving}>{saving ? 'Saving…' : 'Save delivery'}</button></form>}
      {modal === 'production' && <div className="order-production-list">{selected.Items?.flatMap((item) => (item.ProductionOrders || []).map((job) => <form className="order-production-job" key={job.id} onSubmit={(event) => handleProduction(event, job)}><h3>{item.product_name} <small>{item.sku}</small></h3><label>Production stage<select value={productionForms[job.id]?.production_stage_id || String(job.production_stage_id)} onChange={(e) => updateJobForm(job.id, 'production_stage_id', e.target.value)}>{stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.name}</option>)}</select></label><label>Job status<select value={productionForms[job.id]?.status || job.status} onChange={(e) => updateJobForm(job.id, 'status', e.target.value)}>{['PENDING', 'IN_PROGRESS', 'QUALITY_CHECK', 'COMPLETED', 'DELAYED'].map((status) => <option key={status} value={status}>{label(status)}</option>)}</select></label><label>Expected completion<input type="date" required value={productionForms[job.id]?.expected_completion_date || ''} onChange={(e) => updateJobForm(job.id, 'expected_completion_date', e.target.value)} /></label><label>Notes<input value={productionForms[job.id]?.notes || ''} onChange={(e) => updateJobForm(job.id, 'notes', e.target.value)} maxLength={500} /></label><button className="order-modal-primary" disabled={saving}>{saving ? 'Saving…' : 'Save production update'}</button></form>))}{!selected.Items?.some((item) => item.ProductionOrders?.length) && <p className="orders-modal-muted">No production jobs are linked to this order yet.</p>}</div>}
    </section></div>}
  </main>;
};

export default Orders;
