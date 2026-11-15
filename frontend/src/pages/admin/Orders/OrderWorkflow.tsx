import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { getOrder, updateOrder, updateOrderDelivery, updateOrderProduction } from '../../../api/orderApi';

type Screen = 'view' | 'production' | 'delivery';
type Stage = { id: number; name: string; sequence_no: number };
type ProductionLog = { id: number; production_stage_id: number; started_at: string; completed_at?: string | null; remarks?: string; ProductionStageId?: Stage };
type Job = { id: number; status: string; priority: string; production_stage_id: number; expected_completion_date?: string; start_date?: string; completed_at?: string; notes?: string; ProductionStageId?: Stage; Logs?: ProductionLog[] };
type Item = { id: number; product_type: string; product_name: string; sku: string; quantity: number; unit_price: string; line_total: string; variant_name?: string; quality_name?: string; size_name?: string; color_name?: string; ProductionOrders?: Job[] };
type Delivery = { id: number; status: string; scheduled_date?: string; carrier_name?: string; tracking_reference?: string; vehicle_no?: string; received_by?: string; remarks?: string; dispatched_at?: string; delivered_at?: string };
type Order = { id: number; order_no: string; order_date: string; subtotal: string; discount_amount?: string; shipping_amount?: string; tax_amount?: string; total_amount: string; advance_paid: string; balance_due: string; payment_status: string; order_status: string; expected_delivery_date?: string; cancel_reason?: string; CustomerId?: { full_name: string; email: string; phone?: string }; ShippingAddressId?: { line1: string; line2?: string; city: string; state: string; pincode: string }; Items?: Item[]; Payments?: Array<{ id: number; payment_type: string; amount: string; method: string; status: string; paid_at?: string; transaction_ref?: string }>; Deliveries?: Delivery[]; StatusHistory?: Array<{ from_status?: string; to_status: string; remarks?: string; changed_at: string }> };
type Props = { orderId: number; initialScreen: Screen; stages: Stage[]; onBack: () => void; onChanged: () => void };
type DeliveryForm = { status: string; scheduled_date: string; carrier_name: string; tracking_reference: string; vehicle_no: string; received_by: string; remarks: string };
type ProductionForm = { status: string; production_stage_id: string; expected_completion_date: string; notes: string };

const orderNames: Record<string, string> = { NEW: 'New', AWAITING_ADVANCE: 'Awaiting Advance', CONFIRMED: 'Confirmed', IN_PRODUCTION: 'In Production', READY_FOR_DISPATCH: 'Ready for Dispatch', DISPATCHED: 'Dispatched', DELIVERED: 'Delivered', CANCELLED: 'Cancelled' };
const deliveryNames: Record<string, string> = { NOT_SCHEDULED: 'Not Ready', SCHEDULED: 'Scheduled', READY_FOR_DISPATCH: 'Ready for Dispatch', DISPATCHED: 'Dispatched', IN_TRANSIT: 'In Transit', OUT_FOR_DELIVERY: 'Out for Delivery', DELIVERED: 'Delivered', FAILED: 'Failed' };
const paymentNames: Record<string, string> = { PENDING: 'Pending', PARTIAL: 'Partially Paid', PAID: 'Paid', REFUNDED: 'Refunded' };
const productionStatusNames: Record<string, string> = { PENDING: 'Not Started', IN_PROGRESS: 'In Progress', QUALITY_CHECK: 'Quality Check', COMPLETED: 'Completed', DELAYED: 'On Hold' };
const productionTransitions: Record<string, string[]> = { PENDING: ['PENDING', 'IN_PROGRESS', 'DELAYED'], IN_PROGRESS: ['PENDING', 'IN_PROGRESS', 'DELAYED', 'COMPLETED'], QUALITY_CHECK: ['PENDING', 'IN_PROGRESS', 'DELAYED', 'COMPLETED'], DELAYED: ['PENDING', 'IN_PROGRESS', 'DELAYED', 'COMPLETED'], COMPLETED: ['COMPLETED'] };
const deliveryStatusChoices = ['NOT_SCHEDULED', 'READY_FOR_DISPATCH', 'DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const money = (amount?: string | number) => `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const title = (value?: string) => (value || '—').replaceAll('_', ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
const dateLabel = (date?: string) => date ? new Date(`${date.slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const emptyDelivery: DeliveryForm = { status: 'NOT_SCHEDULED', scheduled_date: '', carrier_name: '', tracking_reference: '', vehicle_no: '', received_by: '', remarks: '' };

const OrderWorkflow = ({ orderId, initialScreen, stages, onBack, onChanged }: Props) => {
  const [screen, setScreen] = useState<Screen>(initialScreen);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modal, setModal] = useState<'order' | 'production' | 'delivery' | null>(null);
  const [orderStatus, setOrderStatus] = useState('NEW');
  const [expectedDelivery, setExpectedDelivery] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [deliveryForm, setDeliveryForm] = useState<DeliveryForm>(emptyDelivery);
  const [productionId, setProductionId] = useState('');
  const [productionForm, setProductionForm] = useState<ProductionForm>({ status: 'PENDING', production_stage_id: '', expected_completion_date: '', notes: '' });
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++latestLoad.current;
    setLoading(true);
    setOrder(null); setError(''); setNotice(''); setProductionId(''); setProductionForm({ status: 'PENDING', production_stage_id: '', expected_completion_date: '', notes: '' });
    try {
      const response = await getOrder(orderId);
      if (requestId !== latestLoad.current) return;
      const detail = response.data.data as Order;
      setOrder(detail);
      const delivery = detail.Deliveries?.[0];
      setDeliveryForm({ status: delivery?.status || 'NOT_SCHEDULED', scheduled_date: delivery?.scheduled_date?.slice(0, 10) || detail.expected_delivery_date?.slice(0, 10) || '', carrier_name: delivery?.carrier_name || '', tracking_reference: delivery?.tracking_reference || '', vehicle_no: delivery?.vehicle_no || '', received_by: delivery?.received_by || '', remarks: delivery?.remarks || '' });
      const jobs = detail.Items?.flatMap((item) => item.ProductionOrders || []) || [];
      const orderedStages = [...stages].sort((a, b) => a.sequence_no - b.sequence_no);
      const activeJob = jobs.find((job) => job.status !== 'COMPLETED') || jobs.find((job) => (orderedStages.find((stage) => stage.id === job.production_stage_id)?.sequence_no || 0) < (orderedStages[orderedStages.length - 1]?.sequence_no || 0)) || jobs[0];
      if (activeJob) {
        const jobStage = orderedStages.find((stage) => stage.id === activeJob.production_stage_id);
        const nextStage = activeJob.status === 'COMPLETED' && jobStage ? orderedStages.find((stage) => stage.sequence_no === jobStage.sequence_no + 1) : undefined;
        setProductionId(String(activeJob.id));
        setProductionForm({ status: nextStage ? 'IN_PROGRESS' : activeJob.status === 'QUALITY_CHECK' ? 'IN_PROGRESS' : activeJob.status, production_stage_id: String(nextStage?.id || activeJob.production_stage_id), expected_completion_date: activeJob.expected_completion_date?.slice(0, 10) || '', notes: activeJob.notes || '' });
      }
    } catch (err) {
      if (requestId !== latestLoad.current) return;
      const apiError = err as AxiosError<{ message?: string }>;
      setError(apiError.response?.data?.message || 'Unable to load order details.');
    } finally { if (requestId === latestLoad.current) setLoading(false); }
  }, [orderId, stages]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => { window.clearTimeout(timer); latestLoad.current += 1; };
  }, [load]);
  const allJobs = useMemo(() => order?.Items?.flatMap((item) => (item.ProductionOrders || []).map((job) => ({ ...job, item }))) || [], [order]);
  const currentDelivery = order?.Deliveries?.[0];
  const address = order?.ShippingAddressId;
  const addressText = address ? [address.line1, address.line2, address.city, address.state, address.pincode].filter(Boolean).join(', ') : 'Delivery address not provided';
  const raiseModal = (which: 'order' | 'production' | 'delivery') => {
    setError(''); setNotice(''); setModal(which);
    if (which === 'order' && order) { setOrderStatus(order.order_status); setExpectedDelivery(order.expected_delivery_date?.slice(0, 10) || ''); setCancelReason(order.cancel_reason || ''); }
    if (which === 'delivery' && order) setDeliveryForm({ status: currentDelivery?.status || 'NOT_SCHEDULED', scheduled_date: currentDelivery?.scheduled_date?.slice(0, 10) || order.expected_delivery_date?.slice(0, 10) || '', carrier_name: currentDelivery?.carrier_name || '', tracking_reference: currentDelivery?.tracking_reference || '', vehicle_no: currentDelivery?.vehicle_no || '', received_by: currentDelivery?.received_by || '', remarks: currentDelivery?.remarks || '' });
  };
  const selectJob = (id: string) => {
    setProductionId(id);
    const job = allJobs.find((candidate) => String(candidate.id) === id);
    if (job) {
      const orderedStages = [...stages].sort((a, b) => a.sequence_no - b.sequence_no);
      const jobStage = orderedStages.find((stage) => stage.id === job.production_stage_id);
      const nextStage = job.status === 'COMPLETED' && jobStage ? orderedStages.find((stage) => stage.sequence_no === jobStage.sequence_no + 1) : undefined;
      setProductionForm({ status: nextStage ? 'IN_PROGRESS' : job.status === 'QUALITY_CHECK' ? 'IN_PROGRESS' : job.status, production_stage_id: String(nextStage?.id || job.production_stage_id), expected_completion_date: job.expected_completion_date?.slice(0, 10) || '', notes: job.notes || '' });
    }
  };
  const handleError = (err: unknown, fallback: string) => {
    const apiError = err as AxiosError<{ message?: string }>;
    setError(apiError.response?.data?.message || fallback);
  };
  const afterSave = async (message: string) => { setModal(null); await load(); setNotice(message); onChanged(); };
  const saveOrder = async (event: FormEvent) => {
    event.preventDefault(); if (!order) return; setSaving(true); setError('');
    try { await updateOrder(order.id, { order_status: orderStatus, expected_delivery_date: expectedDelivery, cancel_reason: cancelReason }); await afterSave(`${order.order_no} updated.`); }
    catch (err) { handleError(err, 'Unable to update the order.'); }
    finally { setSaving(false); }
  };
  const saveDelivery = async (event: FormEvent) => {
    event.preventDefault(); if (!order) return; setSaving(true); setError('');
    try { await updateOrderDelivery(order.id, deliveryForm); await afterSave(`Delivery updated for ${order.order_no}.`); }
    catch (err) { handleError(err, 'Unable to update delivery.'); }
    finally { setSaving(false); }
  };
  const saveProduction = async (event: FormEvent) => {
    event.preventDefault(); if (!order || !productionId) return; setSaving(true); setError('');
    try { await updateOrderProduction(order.id, productionId, productionForm); await afterSave(`Production updated for ${order.order_no}.`); }
    catch (err) { handleError(err, 'Unable to update production.'); }
    finally { setSaving(false); }
  };

  if (loading) return <main className="orders order-workflow"><p className="orders-table-empty">Loading order details…</p></main>;
  if (!order) return <main className="orders order-workflow"><button className="workflow-back" onClick={onBack}>← Back to orders</button><div className="orders-alert is-error">{error || 'Order not found.'}</div></main>;
  const orderStatusOptions = Object.entries(orderNames);
  const activityHistory = [...(order.StatusHistory || [])].sort((a, b) => new Date(a.changed_at).getTime() - new Date(b.changed_at).getTime());
  const jobs = order.Items?.flatMap((item) => (item.ProductionOrders || []).map((job) => ({ ...job, item }))) || [];
  const stagesSorted = [...stages].sort((a, b) => a.sequence_no - b.sequence_no);
  const currentJob = jobs.find((job) => job.status !== 'COMPLETED') || jobs[0];
  const currentStage = currentJob?.ProductionStageId?.name || 'Not started';
  const finalStageId = stagesSorted[stagesSorted.length - 1]?.id;
  const everyItemHasJob = Boolean(order.Items?.length) && order.Items!.every((item) => item.ProductionOrders?.length);
  const allProductionFinished = everyItemHasJob && jobs.length > 0 && jobs.every((job) => job.status === 'COMPLETED' && job.production_stage_id === finalStageId);
  const prematureReadyForDispatch = order.order_status === 'READY_FOR_DISPATCH' && !allProductionFinished;
  const canManageProduction = ['CONFIRMED', 'IN_PRODUCTION'].includes(order.order_status) || prematureReadyForDispatch;
  const selectedProductionJob = jobs.find((job) => String(job.id) === productionId);
  const selectedStage = stagesSorted.find((stage) => stage.id === Number(productionForm.production_stage_id));
  const selectedJobStage = stagesSorted.find((stage) => stage.id === selectedProductionJob?.production_stage_id);
  const productionStatusOptions = selectedProductionJob?.status === 'COMPLETED' && selectedStage?.id !== selectedJobStage?.id
    ? ['PENDING', 'IN_PROGRESS', 'DELAYED', 'COMPLETED']
    : productionTransitions[selectedProductionJob?.status || 'PENDING'] || ['PENDING'];
  const deliveryStatusOptions = [...deliveryStatusChoices];
  if (currentDelivery?.status === 'SCHEDULED' || currentDelivery?.status === 'FAILED') deliveryStatusOptions.splice(1, 0, currentDelivery.status);
  const canManageDelivery = order.order_status !== 'CANCELLED';
  const beginProduction = () => {
    if (jobs.length) { raiseModal('production'); return; }
    setError(''); setNotice(''); setOrderStatus('IN_PRODUCTION'); setExpectedDelivery((order.expected_delivery_date || currentDelivery?.scheduled_date)?.slice(0, 10) || ''); setCancelReason(order.cancel_reason || ''); setModal('order');
  };
  const deliveryCurrentIndex: Record<string, number> = { NOT_SCHEDULED: -1, SCHEDULED: 0, READY_FOR_DISPATCH: 0, DISPATCHED: 1, IN_TRANSIT: 2, OUT_FOR_DELIVERY: 3, DELIVERED: 4, FAILED: -1 };
  const stepNames = ['Ready for Dispatch', 'Dispatched', 'In Transit', 'Out for Delivery', 'Delivered'];
  const displayTitle = screen === 'view' ? 'Order details' : screen === 'production' ? 'Production Tracking' : 'Delivery Tracking';

  return <main className="orders order-workflow">
    <header className="workflow-page-heading"><div><h1>{displayTitle}</h1><p>{order.order_no} · {order.CustomerId?.full_name || 'Customer'}</p></div><div className="workflow-heading-actions"><button className="workflow-back" onClick={onBack}>← Back to orders</button><span className="orders-data-badge"><i /> Live data</span></div></header>
    {(error || notice) && !modal && <div className={`orders-alert ${error ? 'is-error' : ''}`} role="status">{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss">×</button></div>}
    <section className="workflow-order-heading"><div><p className="workflow-order-number">{order.order_no} <span className={`order-pill status-${order.order_status.toLowerCase()}`}>{orderStatusOptions.find(([value]) => value === order.order_status)?.[1] || title(order.order_status)}</span></p><p>Placed {dateLabel(order.order_date)} · {jobs.length ? 'Production order' : 'Customer order'}</p></div><div><button className="workflow-secondary-button" onClick={() => raiseModal('order')}>Update order status</button><button className="workflow-primary-button" disabled={(screen === 'production' && !canManageProduction) || (screen === 'delivery' && !canManageDelivery)} onClick={() => screen === 'production' ? beginProduction() : screen === 'delivery' ? raiseModal('delivery') : raiseModal('order')}>{screen === 'production' ? (jobs.length ? 'Update production' : 'Start production') : screen === 'delivery' ? 'Update delivery' : 'Manage order'}</button></div></section>
    <nav className="workflow-tabs" aria-label="Order sections"><button className={screen === 'view' ? 'is-active' : ''} onClick={() => setScreen('view')}>Order overview</button><button className={screen === 'production' ? 'is-active' : ''} onClick={() => setScreen('production')}>Production tracking</button><button className={screen === 'delivery' ? 'is-active' : ''} onClick={() => setScreen('delivery')}>Delivery tracking</button></nav>

    {screen === 'view' && <div className="workflow-layout"><div className="workflow-main-column">
      <section className="workflow-card"><header className="workflow-card-heading"><div><h2>Ordered products</h2><p>Product configuration and agreed order price</p></div><span className="workflow-count">{order.Items?.length || 0} {(order.Items?.length || 0) === 1 ? 'item' : 'items'}</span></header>
        {order.Items?.map((item) => <article className="workflow-product" key={item.id}><div className="workflow-product-image">{item.product_type}</div><div className="workflow-product-info"><small>{title(item.product_type)} · {item.sku}</small><h3>{item.product_name}</h3><div className="workflow-product-specs">{[['Size', item.size_name], ['Color', item.color_name], ['Quality', item.quality_name], ['Variant', item.variant_name]].filter(([, value]) => value).map(([name, value]) => <div key={String(name)}><small>{name}</small><strong>{value}</strong></div>)}</div><footer><span>Qty: {item.quantity}</span><strong>{money(item.unit_price)} <small>/ unit</small></strong></footer></div></article>)}
      </section>
      <section className="workflow-card"><header className="workflow-card-heading"><div><h2>Order activity</h2><p>Chronological history of important events</p></div></header><ol className="workflow-activity"><li><strong>Order placed</strong><small>{dateLabel(order.order_date)} · System</small></li>{activityHistory.map((entry, index) => <li key={`${entry.changed_at}-${index}`}><strong>{entry.to_status === 'IN_PRODUCTION' ? 'Production started' : entry.to_status === 'CONFIRMED' ? 'Order confirmed' : entry.to_status === 'DELIVERED' ? 'Order delivered' : `Order ${title(entry.to_status).toLowerCase()}`}</strong><small>{new Date(entry.changed_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}{entry.remarks ? ` · ${entry.remarks}` : ''}</small></li>)}</ol></section>
      <section className="workflow-card"><header className="workflow-card-heading"><div><h2>Payment history</h2><p>Payment records linked to this order</p></div><span className={`order-pill payment-${order.payment_status.toLowerCase()}`}>{paymentNames[order.payment_status] || title(order.payment_status)}</span></header><div className="workflow-table-wrap"><table className="workflow-payment-table"><thead><tr><th>Reference</th><th>Type / Method</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>{order.Payments?.map((payment) => <tr key={payment.id}><td><strong>{payment.transaction_ref || `PAY-${payment.id}`}</strong><small>{payment.transaction_ref ? `Payment ref: ${payment.transaction_ref}` : '—'}</small></td><td>{title(payment.payment_type)}<small>{title(payment.method)}</small></td><td>{dateLabel(payment.paid_at)}</td><td>{money(payment.amount)}</td><td><span className={`order-pill ${payment.status === 'SUCCESS' ? 'payment-paid' : 'payment-pending'}`}>{title(payment.status)}</span></td></tr>)}{Number(order.balance_due) > 0 && <tr><td><strong>Not received</strong></td><td>Balance<small>—</small></td><td>—</td><td>{money(order.balance_due)}</td><td><span className="order-pill payment-pending">Pending</span></td></tr>}{!order.Payments?.length && Number(order.balance_due) <= 0 && <tr><td colSpan={5}>No payment entries.</td></tr>}</tbody></table></div></section>
    </div><aside className="workflow-side-column"><section className="workflow-card workflow-amount-card"><h2>Order amount</h2><dl><div><dt>Subtotal</dt><dd>{money(order.subtotal)}</dd></div><div><dt>Discount</dt><dd>{money(order.discount_amount)}</dd></div><div><dt>Tax / delivery</dt><dd>Included / {Number(order.shipping_amount) ? money(order.shipping_amount) : '—'}</dd></div><div className="workflow-total"><dt>Order total</dt><dd>{money(order.total_amount)}</dd></div></dl><div className="workflow-paid"><div><strong>Advance paid</strong><b>{money(order.advance_paid)}</b></div><span><i style={{ width: `${Math.min(100, Number(order.total_amount) ? Number(order.advance_paid) / Number(order.total_amount) * 100 : 0)}%` }} /></span><small>{Math.round(Number(order.total_amount) ? Number(order.advance_paid) / Number(order.total_amount) * 100 : 0)}% of total received</small></div><dl><div><dt>Required advance (25%)</dt><dd>{money(Number(order.total_amount) * 0.25)}</dd></div><div><dt>Outstanding amount</dt><dd className="workflow-outstanding">{money(order.balance_due)}</dd></div></dl></section>
      <section className="workflow-card"><h2>Customer &amp; delivery</h2><div className="workflow-customer"><span>{order.CustomerId?.full_name?.split(' ').map((part) => part[0]).slice(0, 2).join('') || 'CU'}</span><div><strong>{order.CustomerId?.full_name || 'Customer'}</strong><small>{order.CustomerId?.phone || order.CustomerId?.email || '—'}</small></div></div><dl><div className="workflow-stack"><dt>Delivery address</dt><dd>{addressText}</dd></div><div className="workflow-stack"><dt>Expected delivery</dt><dd><strong>{dateLabel(order.expected_delivery_date || currentDelivery?.scheduled_date)}</strong></dd></div><div className="workflow-stack"><dt>Current production stage</dt><dd><strong>{currentStage}</strong><span className="workflow-stage-pill">{currentJob ? productionStatusNames[currentJob.status] || title(currentJob.status) : 'Not started'}</span></dd></div></dl><button className="workflow-wide-link" onClick={() => setScreen('delivery')}>View delivery details →</button></section><button className="workflow-cancel-link" disabled={['CANCELLED', 'DISPATCHED', 'DELIVERED'].includes(order.order_status)} onClick={() => { setOrderStatus('CANCELLED'); setExpectedDelivery(order.expected_delivery_date?.slice(0, 10) || ''); setCancelReason(order.cancel_reason || ''); setModal('order'); }}>Cancel this order</button></aside></div>}

    {screen === 'production' && <div className="workflow-layout"><div className="workflow-main-column">{!canManageProduction && <div className="orders-alert">Production is read-only while this order is {title(order.order_status).toLowerCase()}.</div>}<section className="workflow-card workflow-progress-card"><header className="workflow-card-heading"><div><h2>Production progress</h2><p>Update each stage in sequence and preserve production history.</p></div><button className="workflow-primary-button" disabled={!canManageProduction} onClick={beginProduction}>{jobs.length ? 'Update stage' : 'Start production'}</button></header><div className="workflow-current-stage"><small>Current stage</small><strong>{currentStage}</strong></div>{jobs.length ? jobs.map((job) => <article className="workflow-job-block" key={job.id}><header><div><strong>{job.item.product_name}</strong><small>{job.item.sku} · Qty {job.item.quantity}</small></div><span className={`workflow-job-pill job-${job.status.toLowerCase()}`}>{productionStatusNames[job.status] || title(job.status)}</span></header><ol className="workflow-stage-list">{stagesSorted.map((stage) => { const log = job.Logs?.filter((entry) => entry.production_stage_id === stage.id).sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime())[0]; const isCurrent = stage.id === job.production_stage_id; const complete = Boolean(log?.completed_at) || (isCurrent && job.status === 'COMPLETED'); const active = isCurrent && !complete; return <li className={complete ? 'is-complete' : active ? 'is-current' : ''} key={stage.id}><span className="workflow-stage-marker">{complete ? '✓' : stage.sequence_no}</span><div><strong>{stage.name}</strong><small>{complete ? 'Stage completed.' : active ? job.notes || `Current stage · ${productionStatusNames[job.status] || title(job.status)}` : 'Waiting for previous stage completion.'}</small>{log && <small>Recorded {dateLabel(log.started_at)}{log.remarks ? ` · ${log.remarks}` : ''}</small>}</div><span className="workflow-job-pill">{complete ? 'Completed' : active ? productionStatusNames[job.status] || title(job.status) : 'Not Started'}</span></li>; })}</ol></article>) : <p className="orders-modal-muted">No production jobs are linked yet. Start production to create a job for each order item.</p>}</section></div><aside className="workflow-side-column"><section className="workflow-card"><h2>Production notes</h2><p className="workflow-note-label">Latest remarks</p><p className="workflow-note-text">{currentJob?.notes || 'No production remarks have been added.'}</p><hr /><p className="workflow-note-label">Production history</p>{jobs.flatMap((job) => job.Logs || []).sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime()).slice(0, 5).map((log) => <p className="workflow-note-text" key={log.id}>{log.ProductionStageId?.name || 'Stage update'} · {dateLabel(log.started_at)}{log.remarks ? ` — ${log.remarks}` : ''}</p>)}<button className="workflow-wide-link" disabled={!canManageProduction} onClick={beginProduction}>{jobs.length ? 'Add update / remarks' : 'Start production'}</button></section></aside></div>}

    {screen === 'delivery' && <div className="workflow-layout"><div className="workflow-main-column"><section className="workflow-card workflow-progress-card"><header className="workflow-card-heading"><div><h2>Delivery progress</h2><p>Dispatch, carrier and delivery confirmation</p></div><button className="workflow-primary-button" disabled={!canManageDelivery} onClick={() => raiseModal('delivery')}>Update delivery</button></header><div className="workflow-delivery-summary"><div><small>Delivery status</small><strong className={`delivery-state delivery-${(currentDelivery?.status || 'NOT_SCHEDULED').toLowerCase()}`}>{deliveryNames[currentDelivery?.status || 'NOT_SCHEDULED'] || title(currentDelivery?.status)}</strong></div><div><small>Expected delivery</small><strong>{dateLabel(order.expected_delivery_date || currentDelivery?.scheduled_date)}</strong></div><div><small>Actual delivery</small><strong>{currentDelivery?.delivered_at ? dateLabel(currentDelivery.delivered_at) : 'Not delivered'}</strong></div></div><ol className="workflow-delivery-steps">{stepNames.map((name, index) => <li className={index <= deliveryCurrentIndex[currentDelivery?.status || 'NOT_SCHEDULED'] ? 'is-complete' : ''} key={name}><span>{index < deliveryCurrentIndex[currentDelivery?.status || 'NOT_SCHEDULED'] ? '✓' : index + 1}</span><strong>{name}</strong><small>{index < deliveryCurrentIndex[currentDelivery?.status || 'NOT_SCHEDULED'] ? 'Complete' : index === deliveryCurrentIndex[currentDelivery?.status || 'NOT_SCHEDULED'] ? 'Current' : 'Pending'}</small></li>)}</ol></section></div><aside className="workflow-side-column"><section className="workflow-card"><h2>Dispatch information</h2><dl><div className="workflow-stack"><dt>Delivery address</dt><dd>{addressText}</dd></div><div className="workflow-stack"><dt>Delivery partner / carrier</dt><dd><strong>{currentDelivery?.carrier_name || 'Not assigned'}</strong></dd></div><div className="workflow-stack"><dt>Tracking reference</dt><dd><strong>{currentDelivery?.tracking_reference || '—'}</strong></dd></div><div className="workflow-stack"><dt>Dispatch date</dt><dd>{currentDelivery?.dispatched_at ? dateLabel(currentDelivery.dispatched_at) : '—'}</dd></div><div className="workflow-stack"><dt>Delivery date</dt><dd>{currentDelivery?.delivered_at ? dateLabel(currentDelivery.delivered_at) : '—'}</dd></div><div className="workflow-stack"><dt>Delivery remarks</dt><dd>{currentDelivery?.remarks || 'No delivery remarks yet.'}</dd></div></dl><button className="workflow-wide-link" onClick={() => raiseModal('delivery')}>Edit delivery details</button></section></aside></div>}

    {modal && <div className="order-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModal(null); }}><section className="order-modal workflow-modal" role="dialog" aria-modal="true" aria-labelledby="workflow-modal-title"><button className="order-modal-close" type="button" onClick={() => { if (!saving) setModal(null); }} aria-label="Close">×</button><p className="order-modal-eyebrow">{order.order_no}</p><h2 id="workflow-modal-title">{modal === 'order' ? 'Update order status' : modal === 'production' ? 'Update production' : 'Update delivery details'}</h2><div className="workflow-modal-order"><strong>{order.CustomerId?.full_name}</strong><span>{order.Items?.[0]?.product_name}</span><b>{money(order.total_amount)}</b></div>{error && <div className="orders-modal-error" role="alert">{error}</div>}
      {modal === 'order' && <form className="order-workflow-form" onSubmit={saveOrder}><label className="order-full-field">New order status<select value={orderStatus} onChange={(event) => setOrderStatus(event.target.value)}>{orderStatusOptions.map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label><p className="workflow-form-hint order-full-field">Status changes follow the allowed order workflow. Payment, production and delivery statuses remain independent.</p><label>Expected delivery date<input type="date" value={expectedDelivery} onChange={(event) => setExpectedDelivery(event.target.value)} /></label>{orderStatus === 'CANCELLED' && <label className="order-full-field">Cancellation reason<textarea required value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} maxLength={255} /></label>}<div className="workflow-modal-actions order-full-field"><button type="button" className="workflow-secondary-button" disabled={saving} onClick={() => setModal(null)}>Cancel</button><button className="workflow-primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div></form>}
      {modal === 'production' && <form className="order-workflow-form" onSubmit={saveProduction}><label className="order-full-field">Order item<select value={productionId} onChange={(event) => selectJob(event.target.value)} required>{jobs.map((job) => <option key={job.id} value={job.id}>{job.item.product_name} · {job.item.sku}</option>)}</select></label><label>Production stage<select value={productionForm.production_stage_id} onChange={(event) => { const chosenStage = stagesSorted.find((stage) => String(stage.id) === event.target.value); const advances = Boolean(selectedProductionJob && selectedJobStage && selectedProductionJob.status === 'COMPLETED' && chosenStage && chosenStage.sequence_no === selectedJobStage.sequence_no + 1); setProductionForm({ ...productionForm, production_stage_id: event.target.value, status: advances ? 'IN_PROGRESS' : productionForm.status }); }} required>{stagesSorted.map((stage) => <option key={stage.id} value={stage.id} disabled={Boolean(selectedJobStage && selectedProductionJob && stage.id !== selectedJobStage.id && !(selectedProductionJob.status === 'COMPLETED' && stage.sequence_no === selectedJobStage.sequence_no + 1))}>{stage.name}</option>)}</select></label><label>Stage status<select value={productionForm.status} onChange={(event) => setProductionForm({ ...productionForm, status: event.target.value })}>{productionStatusOptions.map((status) => <option key={status} value={status}>{productionStatusNames[status]}</option>)}</select></label><label className="order-full-field">Expected completion<input type="date" required value={productionForm.expected_completion_date} onChange={(event) => setProductionForm({ ...productionForm, expected_completion_date: event.target.value })} /></label><label className="order-full-field">Admin remarks<textarea value={productionForm.notes} onChange={(event) => setProductionForm({ ...productionForm, notes: event.target.value })} maxLength={500} /></label><p className="workflow-form-hint order-full-field">Stages must be completed in sequence. Completing the final stage does not mark the order as delivered.</p><div className="workflow-modal-actions order-full-field"><button type="button" className="workflow-secondary-button" disabled={saving} onClick={() => setModal(null)}>Cancel</button><button className="workflow-primary-button" disabled={saving || !jobs.length || !canManageProduction}>{saving ? 'Saving…' : 'Save changes'}</button></div></form>}
      {modal === 'delivery' && <form className="order-workflow-form" onSubmit={saveDelivery}><label className="order-full-field">Delivery status<select value={deliveryForm.status} onChange={(event) => setDeliveryForm({ ...deliveryForm, status: event.target.value })}>{deliveryStatusOptions.map((status) => <option key={status} value={status}>{deliveryNames[status]}</option>)}</select></label><label>Expected delivery date<input type="date" value={deliveryForm.scheduled_date || expectedDelivery} required={['SCHEDULED', 'READY_FOR_DISPATCH'].includes(deliveryForm.status)} onChange={(event) => setDeliveryForm({ ...deliveryForm, scheduled_date: event.target.value })} /></label><label>Carrier / delivery partner<input value={deliveryForm.carrier_name} required={['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(deliveryForm.status)} onChange={(event) => setDeliveryForm({ ...deliveryForm, carrier_name: event.target.value })} maxLength={100} placeholder="e.g. Own delivery team" /></label><label className="order-full-field">Tracking reference<input value={deliveryForm.tracking_reference} required={['DISPATCHED', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(deliveryForm.status)} onChange={(event) => setDeliveryForm({ ...deliveryForm, tracking_reference: event.target.value })} maxLength={100} placeholder="Enter tracking ID" /></label><label>Vehicle number<input value={deliveryForm.vehicle_no} onChange={(event) => setDeliveryForm({ ...deliveryForm, vehicle_no: event.target.value })} maxLength={20} /></label><label>Received by<input value={deliveryForm.received_by} onChange={(event) => setDeliveryForm({ ...deliveryForm, received_by: event.target.value })} maxLength={100} /></label><label className="order-full-field">Delivery remarks<textarea value={deliveryForm.remarks} onChange={(event) => setDeliveryForm({ ...deliveryForm, remarks: event.target.value })} maxLength={255} /></label><p className="workflow-form-hint order-full-field">Carrier and tracking reference are required from dispatch onward. Confirm delivery only after the order reaches Out for Delivery.</p><div className="workflow-modal-actions order-full-field"><button type="button" className="workflow-secondary-button" disabled={saving} onClick={() => setModal(null)}>Cancel</button><button className="workflow-primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></div></form>}
    </section></div>}
  </main>;
};

export default OrderWorkflow;
