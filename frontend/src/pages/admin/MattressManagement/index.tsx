import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useMattresses } from './hooks/useMattresses';
import { mattressService, type MattressPayload, type MattressRecord } from './services/mattressService';
import './MattressManagement.css';
import { useToast } from '../../../components/common/Toast';

type DialogMode = 'add' | 'edit' | 'view' | null;
const CATEGORY_OPTIONS = ['Latex', 'Memory Foam', 'Orthopedic', 'Hybrid'];
const emptyForm = (): MattressPayload => ({
  product_code: '', name: '', category_name: 'Latex', category_id: 0,
  size_id: 0, variant_id: 0, price: 0, stock_status: 'IN_STOCK',
  status: 'ACTIVE', warranty_months: 12, image_url: '', meta_description: ''
});
const money = (v: string | number) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const messageOf = (e: unknown) => {
  const x = e as { response?: { data?: { message?: string } }; message?: string };
  return x.response?.data?.message || x.message || 'Unable to complete the request.';
};
const stockLabel: Record<MattressRecord['stock_status'], string> = {
  IN_STOCK: 'In stock', LOW_STOCK: 'Low stock', OUT_OF_STOCK: 'Out of stock', MADE_TO_ORDER: 'Made to order'
};

export default function MattressManagement() {
  const toast = useToast();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All categories');
  const [statusFilter, setStatusFilter] = useState('all');
  const { records, sizes, variants, loading, error, refresh, create, update, setStatusFor, remove } = useMattresses(search, statusFilter);
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [selected, setSelected] = useState<MattressRecord | null>(null);
  const [form, setForm] = useState<MattressPayload>(emptyForm());
  const [nextCode, setNextCode] = useState('Generating…');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{ type: 'status' | 'delete'; row: MattressRecord } | null>(null);
  const [imagePreview, setImagePreview] = useState('');

  const filtered = useMemo(() => records.filter(r =>
    categoryFilter === 'All categories' || (r.CategoryId?.name || '') === categoryFilter
  ), [records, categoryFilter]);

  const openDialog = async (mode: Exclude<DialogMode, null>, row?: MattressRecord) => {
    setSelected(row || null);
    setForm(row ? {
      product_code: row.product_code, name: row.name, category_name: row.CategoryId?.name || CATEGORY_OPTIONS[0],
      category_id: row.category_id, size_id: row.size_id, variant_id: row.variant_id,
      price: Number(row.price), stock_status: row.stock_status, status: row.status,
      warranty_months: row.warranty_months, image_url: row.image_url || '',
      meta_description: row.meta_description || ''
    } : emptyForm());
    setImagePreview(row?.image_url || '');
    setFormError('');
    setDialog(mode);
    if (mode === 'add') {
      try { setNextCode(await mattressService.nextProductCode()); }
      catch { setNextCode('MAT-001'); }
    }
  };

  const setField = <K extends keyof MattressPayload>(key: K, value: MattressPayload[K]) =>
    setForm(old => ({ ...old, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.size_id || !form.variant_id || !Number.isFinite(Number(form.price)) || Number(form.price) < 0) {
      setFormError('Enter a mattress name, select size and variant, and provide a valid price.');
      return;
    }
    setSaving(true); setFormError('');
    try {
      const payload = { ...form, product_code: dialog === 'edit' ? form.product_code : nextCode };
      if (dialog === 'edit' && selected) await update(selected.id, payload);
      else await create(payload);
      setDialog(null);

      toast.success(
        dialog === 'edit'
          ? 'Mattress updated successfully.'
          : 'Mattress added successfully.'
      );
    } catch (err) {
      toast.error(messageOf(err));
    }
    finally { setSaving(false); }
  };
  const onImageFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { setFormError('Select a valid image file.'); return; }
    if (file.size > 5 * 1024 * 1024) { setFormError('Image must be 5 MB or smaller.'); return; }
    // The database stores an image URL. Local file selection is preview-only until a media upload endpoint is configured.
    setImagePreview(URL.createObjectURL(file));
    setFormError('Image preview selected. Enter a hosted image URL to persist the image.');
  };

  const doConfirm = async () => {
    if (!confirm) return;
    try {
      if (confirm.type === 'status') {
        await setStatusFor(confirm.row.id, confirm.row.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE');
        toast.info('Mattress status updated successfully.');
      } else {
        await remove(confirm.row.id);
        toast.warning('Mattress deleted successfully.');
      }
      setConfirm(null);
    } catch (e) { toast.error(messageOf(e)); setConfirm(null); }
  };

  return <section className="mattress-management">
    <div className="mm-page-heading">
      <div><h1>Mattress management</h1><p>Manage mattress products, variants, stock, pricing, and availability.</p></div>
      <button className="mm-add-button" onClick={() => void openDialog('add')}>Add mattress <span>＋</span></button>
    </div>
    <section className="mm-list-card">
      <div className="mm-list-toolbar">
        <label className="mm-search"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search product ID, name, or variant..." /></label>
        <div className="mm-filter-group">
          <label>Category <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option>All categories</option>{CATEGORY_OPTIONS.map(c => <option key={c}>{c}</option>)}</select></label>
          <label>Status <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        </div>
      </div>
      {error ? <div className="mm-empty"><p>{error}</p><button className="mm-outline-button" onClick={() => void refresh()}>Retry</button></div> :
        <div className="mm-table-scroll"><table className="mm-table">
          <thead><tr><th>Product</th><th>Product ID</th><th>Category</th><th>Size</th><th>Variant</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={9} className="mm-empty">Loading mattresses…</td></tr> :
              filtered.length === 0 ? <tr><td colSpan={9} className="mm-empty">No mattresses found.</td></tr> :
                filtered.map(row => <tr key={row.id}>
                  <td><div className="mm-product-cell">{row.image_url ? <img src={row.image_url} alt="" /> : <span className="mm-product-fallback">M</span>}<strong>{row.name}</strong></div></td>
                  <td>{row.product_code}</td><td>{row.CategoryId?.name || '—'}</td><td>{row.SizeId?.name || '—'}</td><td>{row.VariantId?.name || '—'}</td>
                  <td><strong>{money(row.price)}</strong></td><td><span className={`mm-pill ${row.stock_status.toLowerCase()}`}>{stockLabel[row.stock_status]}</span></td>
                  <td><span className={`mm-pill ${row.status === 'ACTIVE' ? 'active' : 'inactive'}`}>{row.status === 'ACTIVE' ? 'Active' : 'Inactive'}</span></td>
                  <td><div className="mm-row-actions">
                    <button title="View" aria-label="View" onClick={() => void openDialog('view', row)}>⌕</button>
                    <button title="Edit" aria-label="Edit" onClick={() => void openDialog('edit', row)}>✎</button>
                    <button className="mm-action-text" onClick={() => setConfirm({ type: 'status', row })}>{row.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button>
                    <button className="mm-action-text delete" onClick={() => setConfirm({ type: 'delete', row })}>Delete</button>
                  </div></td>
                </tr>)}
          </tbody>
        </table></div>}
      <footer className="mm-list-footer"><span>Showing {filtered.length} of {records.length} mattresses</span><span>Inventory changes are saved to the database.</span></footer>
    </section>

    {dialog && <div className="mm-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && !saving) setDialog(null); }}>
      <section className="mm-dialog" role="dialog" aria-modal="true" aria-labelledby="mm-dialog-title">
        <button className="mm-close" onClick={() => !saving && setDialog(null)} aria-label="Close">×</button>
        <div className="mm-dialog-scroll">
          <p className="mm-eyebrow">{dialog === 'add' ? 'NEW MATTRESS' : dialog === 'edit' ? 'EDIT MATTRESS' : 'PRODUCT DETAILS'}</p>
          <h2 id="mm-dialog-title">{dialog === 'view' ? selected?.name : dialog === 'edit' ? 'Edit mattress details' : 'Add mattress details'}</h2>
          {dialog === 'view' && selected ? <div className="mm-view-details">
            <div><b>Product ID</b><span>{selected.product_code}</span></div><div><b>Mattress name</b><span>{selected.name}</span></div>
            <div><b>Category master</b><span>{selected.CategoryId?.name || '—'}</span></div><div><b>Size master</b><span>{selected.SizeId?.name || '—'}</span></div>
            <div><b>Variant master</b><span>{selected.VariantId?.name || '—'}</span></div><div><b>Price</b><span>{money(selected.price)}</span></div>
            <div><b>Stock status</b><span>{stockLabel[selected.stock_status]}</span></div><div><b>Account status</b><span>{selected.status === 'ACTIVE' ? 'Active' : 'Inactive'}</span></div>
            {selected.image_url && <img className="mm-view-image" src={selected.image_url} alt={selected.name} />}
            {selected.meta_description && <p>{selected.meta_description}</p>}
          </div> : <form onSubmit={submit}>
            <div className="mm-form-grid">
              <label className="mm-field"><span>Product ID</span><input value={dialog === 'add' ? nextCode : form.product_code} readOnly disabled /></label>
              <label className="mm-field"><span>Mattress name</span><input required value={form.name} onChange={e => setField('name', e.target.value)} placeholder="Enter product name" /></label>
              <label className="mm-field"><span>Category master</span><select value={form.category_name || 'Latex'} onChange={e => setField('category_name', e.target.value)}>{CATEGORY_OPTIONS.map(c => <option key={c}>{c}</option>)}</select></label>
              <label className="mm-field"><span>Size master</span><select required value={form.size_id || ''} onChange={e => setField('size_id', Number(e.target.value))}><option value="">Select size</option>{sizes.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
              <label className="mm-field"><span>Variant master</span><select required value={form.variant_id || ''} onChange={e => setField('variant_id', Number(e.target.value))}><option value="">Select variant</option>{variants.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
              <label className="mm-field"><span>Price</span><input required type="number" min="0" step="0.01" value={form.price || ''} onChange={e => setField('price', Number(e.target.value))} placeholder="₹ 0" /></label>
              <label className="mm-field"><span>Stock status</span><select value={form.stock_status} onChange={e => setField('stock_status', e.target.value as MattressPayload['stock_status'])}><option value="IN_STOCK">In stock</option><option value="LOW_STOCK">Low stock</option><option value="OUT_OF_STOCK">Out of stock</option><option value="MADE_TO_ORDER">Made to order</option></select></label>
              <label className="mm-field"><span>Account status</span><select value={form.status} onChange={e => setField('status', e.target.value as MattressPayload['status'])}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label>
            </div>
            <div className="mm-image-panel">
              <label className="mm-upload-box"><span>{imagePreview ? <img src={imagePreview} alt="Preview" /> : '⇧'}</span><input type="file" accept="image/*" onChange={onImageFile} /><small>Upload image</small></label>
              <div className="mm-image-url"><label className="mm-field"><span>Image URL</span><input value={form.image_url || ''} onChange={e => { setField('image_url', e.target.value); setImagePreview(e.target.value); }} placeholder="Paste an image URL" /></label><small>Or upload an image</small><small>Choose File · JPG or PNG up to 5 MB</small></div>
            </div>
            <label className="mm-field mm-description"><span>Product description</span><textarea rows={4} value={form.meta_description || ''} onChange={e => setField('meta_description', e.target.value)} placeholder="Describe materials, support, and comfort..." /></label>
            {formError && <p className="mm-form-error" role="alert">{formError}</p>}
            <div className="mm-dialog-actions"><button type="button" className="mm-cancel" onClick={() => setDialog(null)}>Cancel</button><button type="submit" className="mm-save" disabled={saving}>{saving ? 'Saving…' : 'Save mattress'}</button></div>
          </form>}
          {dialog === 'view' && <div className="mm-dialog-actions"><button className="mm-cancel" onClick={() => setDialog(null)}>Close</button></div>}
        </div>
      </section>
    </div>}

    {confirm && <div className="mm-overlay"><section className="mm-confirm-dialog"><h3>{confirm.type === 'delete' ? 'Delete mattress?' : 'Change account status?'}</h3><p>{confirm.type === 'delete' ? `Archive ${confirm.row.name}?` : `Are you sure you want to ${confirm.row.status === 'ACTIVE' ? 'deactivate' : 'activate'} ${confirm.row.name}?`}</p><div className="mm-dialog-actions"><button className="mm-cancel" onClick={() => setConfirm(null)}>Cancel</button><button className="mm-save" onClick={() => void doConfirm()}>Confirm</button></div></section></div>}
  </section>;
}
