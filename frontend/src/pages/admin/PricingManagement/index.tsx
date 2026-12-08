import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import api from '../../../api/axios';
import AdminIcon from '../../../components/common/AdminIcon';
import { useAuth } from '../../../auth/AuthContext';
import { hasPermission } from '../../../auth/permissions';
import './PricingManagement.css';

type PriceRow = {
  id: number;
  productType: 'SOFA' | 'MATTRESS';
  productName: string;
  variant: string;
  size: string;
  currentPrice: string;
  effectiveDate: string;
  status: string;
};
type HistoryRow = { id: number; price: string; effectiveDate: string };
type ModalState = { mode: 'update' | 'history'; row: PriceRow } | null;
const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const formatDate = (value: string) => {
  if (!value) return 'Base price';
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(year, month - 1, day));
};
const localDateValue = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const errorMessage = (error: unknown, fallback: string) => {
  const axiosError = error as AxiosError<{ message?: string }>;
  return axiosError.response?.data?.message || fallback;
};

const PricingManagement = () => {
  const { auth } = useAuth();
  const canEdit = hasPermission(auth?.permissions || [], 'pages.pricing.edit');
  const [prices, setPrices] = useState<PriceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [modal, setModal] = useState<ModalState>(null);
  const [updatedPrice, setUpdatedPrice] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const fetchPrices = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await api.get('/pricing');
      if (!response.data.success) throw new Error(response.data.message || 'Unable to load pricing records');
      setPrices(response.data.data);
    } catch (error) {
      setLoadError(errorMessage(error, 'Unable to load pricing records. Check your connection and try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchPrices(); }, [fetchPrices]);

  const filteredPrices = useMemo(() => prices.filter(row => {
    const matchesType = filter === 'ALL' || row.productType === filter;
    return matchesType && row.productName.toLowerCase().includes(search.trim().toLowerCase());
  }), [prices, filter, search]);

  const openUpdate = (row: PriceRow) => {
    setMessage('');
    setUpdatedPrice(String(Number(row.currentPrice)));
    setEffectiveDate(localDateValue());
    setModal({ mode: 'update', row });
  };

  const openHistory = async (row: PriceRow) => {
    setModal({ mode: 'history', row });
    setHistory([]);
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const response = await api.get(`/pricing/${row.id}/history`);
      if (!response.data.success) throw new Error(response.data.message || 'Unable to load pricing history');
      setHistory(response.data.data.records);
    } catch (error) {
      setHistoryError(errorMessage(error, 'Unable to load pricing history. Please try again.'));
    } finally {
      setHistoryLoading(false);
    }
  };

  const savePrice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal || modal.mode !== 'update' || saving) return;
    const amount = Number(updatedPrice);
    if (!Number.isFinite(amount) || amount <= 0) { setMessage('Enter a valid positive price amount.'); return; }
    if (!effectiveDate) { setMessage('Choose an effective date.'); return; }
    if (effectiveDate < localDateValue()) { setMessage('Effective date cannot be in the past.'); return; }
    setSaving(true);
    setMessage('');
    try {
      const response = await api.put(`/pricing/${modal.row.id}`, { amount, effectiveDate });
      if (!response.data.success) throw new Error(response.data.message || 'Unable to save price update');
      setModal(null);
      setMessage('Price updated successfully.');
      await fetchPrices();
    } catch (error) {
      setMessage(errorMessage(error, 'Unable to save price update. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pricing-management">
      <header className="pricing-heading">
        <h1>Pricing management</h1>
        <p>Add and update sofa and mattress prices with effective dates and local history.</p>
      </header>

      <aside className="pricing-notice">
        <span className="pricing-trend" aria-hidden="true">↗</span>
        <div><h2>Shared pricing</h2><p>Price changes are saved with their effective dates and recorded in the shared pricing history.</p></div>
      </aside>

      {message && <div className="pricing-alert" role="status">{message}</div>}
      <section className="pricing-card" aria-label="Product pricing">
        <div className="pricing-controls">
          <label className="pricing-search"><span className="sr-only">Search by product name</span><AdminIcon name="search" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search product name..." /></label>
          <label className="pricing-filter"><span>Product type</span><select value={filter} onChange={event => setFilter(event.target.value)}><option value="ALL">All products</option><option value="MATTRESS">Mattresses</option><option value="SOFA">Sofas</option></select></label>
        </div>
        {loadError ? <div className="pricing-state pricing-error" role="alert">{loadError}<button type="button" onClick={() => void fetchPrices()}>Retry</button></div> : loading ? <div className="pricing-state" role="status">Loading pricing records…</div> : filteredPrices.length === 0 ? <div className="pricing-state">No pricing records found.</div> : (
          <div className="pricing-table-scroll"><table className="pricing-table"><thead><tr><th>Product type</th><th>Product name</th><th>Variant</th><th>Size</th><th>Current price</th><th>Effective date</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{filteredPrices.map(row => <tr key={row.id}>
              <td>{row.productType === 'SOFA' ? 'Sofa' : 'Mattress'}</td><td className="pricing-product-name">{row.productName}</td><td>{row.variant}</td><td>{row.size}</td><td className="pricing-amount">{currency.format(Number(row.currentPrice))}</td><td>{formatDate(row.effectiveDate)}</td><td><span className="pricing-status">{row.status === 'ACTIVE' ? 'Active' : 'Archived'}</span></td>
              <td><div className="pricing-actions"><button className="pricing-action" type="button" onClick={() => void openHistory(row)}>History</button>{canEdit && <button className="pricing-action" type="button" onClick={() => openUpdate(row)}><AdminIcon name="edit" />Update</button>}</div></td>
            </tr>)}</tbody>
          </table></div>
        )}
      </section>

      {modal && <div className="pricing-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !saving) setModal(null); }}>
        <section className="pricing-dialog" role="dialog" aria-modal="true" aria-labelledby="pricing-modal-title">
          <button className="pricing-close" type="button" aria-label="Close dialog" onClick={() => !saving && setModal(null)}>×</button>
          <p className="pricing-eyebrow" id="pricing-modal-title">{modal.mode === 'update' ? 'Price update' : 'Pricing history'}</p>
          <h2>{modal.row.productName}</h2>
          {modal.mode === 'update' ? <form onSubmit={savePrice}>
            <div className="pricing-comparison"><div><span>Current price</span><strong>{currency.format(Number(modal.row.currentPrice))}</strong></div><span className="pricing-arrow">→</span><div><span>Updated price</span><strong>{currency.format(Number(updatedPrice) || 0)}</strong></div></div>
            <div className="pricing-form-grid"><label>Updated price<input type="number" min="0.01" step="0.01" required value={updatedPrice} onChange={event => setUpdatedPrice(event.target.value)} /></label><label>Effective date<input type="date" required value={effectiveDate} min={localDateValue()} onChange={event => setEffectiveDate(event.target.value)} /></label></div>
            <p className="pricing-helper">The new price becomes the latest applicable price from the selected effective date.</p>
            {message && <p className="pricing-modal-error" role="alert">{message}</p>}
            <div className="pricing-modal-actions"><button type="button" className="pricing-secondary" disabled={saving} onClick={() => setModal(null)}>Cancel</button><button className="pricing-primary" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save update'}</button></div>
          </form> : <>
            <div className="pricing-history-list">{historyLoading ? <div className="pricing-state">Loading pricing history…</div> : historyError ? <div className="pricing-state pricing-error" role="alert">{historyError}<button type="button" onClick={() => void openHistory(modal.row)}>Retry</button></div> : history.length === 0 ? <div className="pricing-state">No pricing history is available.</div> : history.map(item => <div className="pricing-history-row" key={item.id}><span>{formatDate(item.effectiveDate)}</span><strong>{currency.format(Number(item.price))}</strong></div>)}</div>
            <div className="pricing-modal-actions"><button className="pricing-primary" type="button" onClick={() => setModal(null)}>Close</button></div>
          </>}
        </section>
      </div>}
    </div>
  );
};

export default PricingManagement;
