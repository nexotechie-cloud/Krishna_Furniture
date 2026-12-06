import { useEffect, useState } from 'react';
import { getMyOrders } from '../../../api/orderApi';

interface CustomerOrder {
  id: number;
  order_no: string;
  order_status: string;
  total_amount: string | number;
  order_date: string;
}

const Orders = () => {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyOrders().then(response => {
      if (active) setOrders(response.data.data || []);
    }).catch(() => {
      if (active) setError('Unable to load your orders right now.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return <section aria-labelledby="customer-orders-title">
    <h2 id="customer-orders-title" style={{ fontSize: '24px', fontWeight: '600', color: '#1a1a1a', marginBottom: '8px' }}>My orders</h2>
    <p style={{ color: '#666' }}>View orders linked to your customer account.</p>
    {loading && <p role="status">Loading orders…</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && orders.length === 0 && <p>You do not have any orders yet.</p>}
    {!loading && orders.map(order => <article key={order.id} style={{ padding: '16px 0', borderBottom: '1px solid #e5e5e5' }}>
      <strong>{order.order_no}</strong><span> · {order.order_status.replaceAll('_', ' ')}</span>
      <div>{new Date(order.order_date).toLocaleDateString()} · ₹{Number(order.total_amount).toLocaleString('en-IN')}</div>
    </article>)}
  </section>;
};

export default Orders;
