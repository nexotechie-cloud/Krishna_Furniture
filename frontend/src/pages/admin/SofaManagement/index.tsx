import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { createSofa, getSofas, resolveSofaImageUrl, updateSofa, updateSofaStatus } from '../../../api/sofaApi';
import type { SofaPayload } from '../../../api/sofaApi';
import './SofaManagement.css';

type Sofa = { id: number; model_code: string; name: string; sofa_type: string; description?: string; starting_price: string | number; status: string; configuration_count: number; image_url?: string | null };
type SofaForm = SofaPayload;
const emptyForm: SofaForm = { name: '', sofa_type: '2_SEATER', starting_price: 0, status: 'DRAFT', description: '' };
const typeNames: Record<string, string> = { '2_SEATER': '2 Seater', '3_SEATER': '3 Seater', '5_SEATER': '5 Seater', L_SHAPE: 'L-Shape', CHAISE: 'Chaise' };
const rupees = (value: string | number) => `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

const SofaManagement = () => {
  const [sofas, setSofas] = useState<Sofa[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Sofa | null>(null);
  const [form, setForm] = useState<SofaForm>(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState('');
  const [imagePreview, setImagePreview] = useState('');

  useEffect(() => () => {
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const loadSofas = useCallback(async () => {
    setLoading(true);
    try { const response = await getSofas(); setSofas(response.data.data || []); }
    catch (err) { const apiError = err as AxiosError<{ message?: string }>; setError(apiError.response?.data?.message || 'Unable to load sofa models. Check the server connection.'); }
    finally { setLoading(false); }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch sofas on mount.
  useEffect(() => { loadSofas(); }, [loadSofas]);

  const visibleSofas = useMemo(() => sofas.filter((sofa) => {
    const matchesStatus = statusFilter === 'ALL' || sofa.status === statusFilter;
    const matchesSearch = `${sofa.name} ${sofa.model_code} ${sofa.description || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  }), [sofas, search, statusFilter]);

  const openCreate = () => { setEditing(null); setForm(emptyForm); setImageFile(null); setImageUrl(''); setImagePreview(''); setError(''); setModalOpen(true); };
  const openEdit = (sofa: Sofa) => {
    setEditing(sofa);
    setForm({ name: sofa.name, sofa_type: sofa.sofa_type, starting_price: Number(sofa.starting_price), status: sofa.status, description: sofa.description || '' });
    setImageFile(null);
    setImageUrl(sofa.image_url && /^https?:\/\//i.test(sofa.image_url) ? sofa.image_url : '');
    setImagePreview(resolveSofaImageUrl(sofa.image_url));
    setError(''); setModalOpen(true);
  };
  const closeModal = () => { if (!saving) setModalOpen(false); };

  const saveSofa = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      if (editing) await updateSofa(editing.id, form, imageFile, imageUrl);
      else await createSofa(form, imageFile, imageUrl);
      setModalOpen(false); setNotice(editing ? 'Sofa model updated.' : 'Sofa model created.'); await loadSofas();
    } catch (err) { const apiError = err as AxiosError<{ message?: string }>; setError(apiError.response?.data?.message || 'Unable to save sofa model.'); }
    finally { setSaving(false); }
  };

  const toggleStatus = async (sofa: Sofa) => {
    const status = sofa.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setError(''); setNotice(''); setSaving(true);
    try { await updateSofaStatus(sofa.id, status); setNotice(status === 'ACTIVE' ? `${sofa.name} activated.` : `${sofa.name} deactivated.`); await loadSofas(); }
    catch (err) { const apiError = err as AxiosError<{ message?: string }>; setError(apiError.response?.data?.message || 'Unable to update sofa status.'); }
    finally { setSaving(false); }
  };

  return <main className="sofa-management">
    <header className="sofa-page-heading"><div><h1>Sofa management</h1><p>Manage models, availability, and product details.</p></div><button className="sofa-add-button" onClick={openCreate}><span>Add sofa</span><b aria-hidden="true">＋</b></button></header>
    {(error || notice) && !modalOpen && <div className={`sofa-alert ${error ? 'is-error' : ''}`} role="status">{error || notice}<button onClick={() => { setError(''); setNotice(''); }} aria-label="Dismiss">×</button></div>}
    <div className="sofa-controls"><label className="sofa-search"><span aria-hidden="true">⌕</span><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search sofa models..." aria-label="Search sofa models" /></label><label className="sofa-status-filter"><span>Status</span><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter sofas by status"><option value="ALL">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="DRAFT">Draft</option></select></label></div>
    {loading ? <p className="sofa-empty">Loading sofa models…</p> : visibleSofas.length ? <section className="sofa-grid" aria-label="Sofa models">{visibleSofas.map((sofa) => <article className="sofa-card" key={sofa.id}>
      <div className="sofa-card-image">{sofa.image_url ? <img src={resolveSofaImageUrl(sofa.image_url)} alt={sofa.name} onError={(event) => { event.currentTarget.style.display = 'none'; }} /> : null}{!sofa.image_url && <div className={`sofa-image-placeholder sofa-image-${sofa.sofa_type.toLowerCase().replace('_', '-')}`} aria-label={`${sofa.name} image unavailable`}><span>KRISHNA</span></div>}</div>
      <div className="sofa-card-content"><span className={`sofa-status-pill sofa-status-${sofa.status.toLowerCase()}`}>{sofa.status === 'ACTIVE' ? 'Active' : sofa.status === 'INACTIVE' ? 'Inactive' : 'Draft'}</span><h2>{sofa.name}</h2><p className="sofa-card-description">{typeNames[sofa.sofa_type] || sofa.sofa_type} · {sofa.configuration_count} configurations</p><p className="sofa-card-price">From {rupees(sofa.starting_price)}</p><div className="sofa-card-actions"><button className="sofa-edit-button" onClick={() => openEdit(sofa)}><span aria-hidden="true">✎</span> Edit</button><button className="sofa-toggle-button" disabled={saving} onClick={() => toggleStatus(sofa)}>{sofa.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</button></div></div>
    </article>)}</section> : <div className="sofa-empty">{sofas.length ? 'No sofa models match your search or status.' : 'No sofa models yet. Add your first sofa model.'}</div>}

    {modalOpen && <div className="sofa-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) closeModal(); }}><section className="sofa-modal" role="dialog" aria-modal="true" aria-labelledby="sofa-modal-title"><button className="sofa-modal-close" type="button" onClick={closeModal} aria-label="Close">×</button><p className="sofa-modal-eyebrow">{editing ? 'EDIT PRODUCT' : 'NEW PRODUCT'}</p><h2 id="sofa-modal-title">{editing ? 'Edit sofa model' : 'Add a sofa model'}</h2>
      {error && <div className="sofa-modal-error" role="alert">{error}</div>}
      <form onSubmit={saveSofa} className="sofa-form"><div className="sofa-form-grid"><label>Model name<input required maxLength={120} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. The Soma" /></label><label>Type<select value={form.sofa_type} onChange={(e) => setForm({ ...form, sofa_type: e.target.value })}><option value="2_SEATER">2 Seater</option><option value="3_SEATER">3 Seater</option><option value="5_SEATER">5 Seater</option><option value="L_SHAPE">L-Shape</option><option value="CHAISE">Chaise</option></select></label><label>Starting price<input required type="number" min="0" step="0.01" value={form.starting_price} onChange={(e) => setForm({ ...form, starting_price: Number(e.target.value) })} placeholder="₹ 0" /></label><label>Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></label><div className="sofa-image-field"><div className="sofa-upload-preview">{imagePreview ? <img src={imagePreview} alt="Sofa preview" /> : <span aria-hidden="true">⇧</span>}</div><div className="sofa-image-inputs"><label htmlFor="sofa-image-url">Image URL</label><input id="sofa-image-url" type="url" value={imageUrl} onChange={(e) => { setImageUrl(e.target.value); setImageFile(null); setImagePreview(e.target.value ? resolveSofaImageUrl(e.target.value) : resolveSofaImageUrl(editing?.image_url)); }} placeholder="Paste an image URL" /><p>Or upload an image</p><label className="sofa-file-picker">Choose file<input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(e) => { const selectedFile = e.target.files?.[0] || null; if (selectedFile && selectedFile.size > 5 * 1024 * 1024) { setError('Image must be 5 MB or smaller.'); e.target.value = ''; return; } setError(''); setImageFile(selectedFile); if (selectedFile) { setImageUrl(''); setImagePreview(URL.createObjectURL(selectedFile)); } else setImagePreview(resolveSofaImageUrl(editing?.image_url)); }} /></label>{imageFile && <small className="sofa-selected-file">{imageFile.name}</small>}</div></div><label className="sofa-description-field">Description<textarea maxLength={5000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Describe the form and comfort..." /></label></div><p className="sofa-image-note">Product image will be saved with this sofa model.</p><div className="sofa-form-actions"><button className="sofa-cancel-button" type="button" onClick={closeModal} disabled={saving}>Cancel</button><button className="sofa-save-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save sofa'}</button></div></form>
    </section></div>}
  </main>;
};

export default SofaManagement;
