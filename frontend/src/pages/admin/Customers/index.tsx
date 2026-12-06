import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import type { AxiosError } from 'axios';
import { useNavigate } from 'react-router-dom';
import { getCustomers, getCustomer } from '../../../api/customerApi';
import './Customers.css';

type Customer = { id: number; full_name: string; email: string; phone?: string; created_at?: string; order_count: number; total_spent: number; Orders?: Array<{ id: number; order_no: string; total_amount: string; order_status: string; order_date: string }>; Addresses?: Array<{ id: number; label?: string; line1: string; line2?: string; city: string; state: string; pincode: string; is_default: boolean }> };
const initials = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
const money = (value: number) => `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const Customers = () => {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selected, setSelected] = useState<Customer | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true); setError('');
      try {
        const result = await getCustomers(search);
        if (active) setCustomers(result.data.data || []);
      } catch (err) {
        const e = err as AxiosError<{ message?: string }>;
        if (active) setError(e.response?.data?.message || 'Unable to load customers. Check the server connection.');
      } finally { if (active) setLoading(false); }
    }, 220);
    return () => { active = false; window.clearTimeout(timer); };
  }, [search]);
  const visible = useMemo(() => customers, [customers]);
  const openCustomer = async (customer: Customer) => {
    try { const result = await getCustomer(customer.id); setSelected(result.data.data); }
    catch { setError('Unable to load customer details.'); }
  };
  return <main className="customers">
    <header className="customers-heading"><h1>Customers</h1><p>Customer profiles, contact details, and order history.</p></header>
    {error && <div className="customer-alert" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss">×</button></div>}
    <section className="customers-card" aria-label="Customers">
      <div className="customers-controls"><label className="customers-search"><span aria-hidden="true">⌕</span><input value={search} onChange={(e: ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)} placeholder="Search customers..." aria-label="Search customers" /></label><span className="customers-count">{customers.length.toLocaleString()} total customers</span></div>
      <div className="customers-list">{loading ? <p className="customers-empty">Loading customers…</p> : visible.length ? visible.map((customer) => <button className="customer-row" key={customer.id} onClick={() => openCustomer(customer)}>
        <span className="customer-identity"><span className="customer-avatar">{initials(customer.full_name)}</span><span><strong>{customer.full_name}</strong><small>{customer.email}</small></span></span>
        <span className="customer-orders">{customer.order_count} {customer.order_count === 1 ? 'order' : 'orders'}</span><strong className="customer-spend">{customer.order_count ? money(customer.total_spent) : '—'}</strong><span className="customer-chevron" aria-hidden="true">›</span>
      </button>) : <p className="customers-empty">No customers found.</p>}</div>
    </section>
    {selected && <div className="customer-modal-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setSelected(null); }}><section className="customer-modal" role="dialog" aria-modal="true" aria-labelledby="customer-modal-title"><button className="customer-modal-close" onClick={() => setSelected(null)} aria-label="Close customer details">×</button>
      <span className="customer-avatar customer-avatar-large">{initials(selected.full_name)}</span><h2 id="customer-modal-title">{selected.full_name}</h2><p className="customer-modal-contact">{selected.email}{selected.phone ? ` · ${selected.phone}` : ''}</p>
      <div className="customer-summary"><div><small>Orders</small><strong>{selected.order_count}</strong></div><div><small>Total spent</small><strong>{money(selected.total_spent)}</strong></div></div>
      <h3>Order history</h3>{selected.Orders?.length ? <div className="customer-order-list">{selected.Orders.map((order) => <div key={order.id}><span><strong>{order.order_no}</strong><small>{new Date(order.order_date).toLocaleDateString()}</small></span><span><strong>{money(Number(order.total_amount))}</strong><small>{order.order_status.replaceAll('_', ' ')}</small></span></div>)}</div> : <p className="customers-empty">No orders yet.</p>}
      <h3>Addresses</h3>{selected.Addresses?.length ? selected.Addresses.map((address) => <p className="customer-address" key={address.id}>{address.label ? `${address.label} · ` : ''}{address.line1}{address.line2 ? `, ${address.line2}` : ''}, {address.city}, {address.state} {address.pincode}{address.is_default ? ' · Default' : ''}</p>) : <p className="customers-empty">No saved addresses.</p>}
      <section className="customer-activity-section"><div><h3>Customer activity</h3><p>Review sign-ins, page visits, product views, and customer actions in one timeline.</p></div><button className="customer-activity-button" onClick={() => { const customerId = selected.id; setSelected(null); navigate(`/admin/customers/${customerId}/activity`); }}>View Activity History <span aria-hidden="true">→</span></button></section>
    </section></div>}
  </main>;
};

export default Customers;
