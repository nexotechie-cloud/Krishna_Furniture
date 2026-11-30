import { useState } from 'react';
import Modal from '../../components/common/Modal';
import Button from '../../components/common/Button';
import './MasterMaintenance.css';
import { useSizes, type MasterStatus } from '../../pages/admin/SizeMaster/hooks/useSizes';
import { useVariants } from '../../pages/admin/VariantMaster/hooks/useVariants';
import { useToast } from '../../components/common/Toast'; import type { ProductType, SizeRecord, SizePayload } from '../../pages/admin/SizeMaster/services/sizeService';
import type { VariantRecord, VariantPayload } from '../../pages/admin/VariantMaster/services/variantService';
type Kind = 'size' | 'variant';
type RecordItem = SizeRecord | VariantRecord;
const dateText = (value?: string) => value ? new Date(value).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const errorText = (e: unknown) => { const x = e as { response?: { data?: { message?: string } }; message?: string }; return x.response?.data?.message || x.message || 'The request could not be completed.' };
export default function MasterMaintenance({ kind }: { kind: Kind }) {
  const toast = useToast();

  const [search, setSearch] = useState(''), [status, setStatus] = useState<MasterStatus>('all'), [productType, setProductType] = useState<ProductType | 'ALL'>('ALL');
  const size = useSizes(search, status, productType), variant = useVariants(search, status, productType);
  const records: RecordItem[] = kind === 'size' ? size.records : variant.records; const loading = kind === 'size' ? size.loading : variant.loading; const error = kind === 'size' ? size.error : variant.error;
  const [deleteTarget, setDeleteTarget] = useState<RecordItem | null>(null);
  const [dialog, setDialog] = useState<'add' | 'edit' | 'view' | null>(null), [selected, setSelected] = useState<RecordItem | null>(null), [confirm, setConfirm] = useState<RecordItem | null>(null), [saving, setSaving] = useState(false), [message, setMessage] = useState(''), [form, setForm] = useState({ name: '', product_type: 'SOFA' as ProductType, dimensions: '', is_active: true });
  const singular = kind === 'size' ? 'size' : 'variant', title = kind === 'size' ? 'Size Master' : 'Variant Master';
  const open = (mode: 'add' | 'edit' | 'view', record?: RecordItem) => { setSelected(record || null); setForm(record ? { name: record.name, product_type: record.product_type, dimensions: 'dimensions' in record ? (record.dimensions || '') : '', is_active: record.is_active } : { name: '', product_type: 'SOFA', dimensions: '', is_active: true }); setMessage(''); setDialog(mode) };
  const close = () => { if (!saving) setDialog(null) };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');

    if (!form.name.trim()) {
      setMessage(`${title.slice(0, -6)} name is required.`);
      return;
    }

    if (kind === 'size' && form.dimensions.trim().length > 60) {
      setMessage('Dimensions must be 60 characters or fewer.');
      return;
    }

    setSaving(true);

    try {
      if (kind === 'size') {
        const payload: SizePayload = {
          name: form.name.trim(),
          product_type: form.product_type,
          dimensions: form.dimensions.trim() || null,
          is_active: form.is_active
        };

        if (dialog === 'edit' && selected) {
          await size.update(selected.id, payload);
          toast.info('Size updated successfully.');
        } else {
          await size.create(payload);
          toast.success('Size added successfully.');
        }
      } else {
        const payload: VariantPayload = {
          name: form.name.trim(),
          product_type: form.product_type,
          is_active: form.is_active
        };

        if (dialog === 'edit' && selected) {
          await variant.update(selected.id, payload);
          toast.info('Variant updated successfully.');
        } else {
          await variant.create(payload);
          toast.success('Variant added successfully.');
        }
      }

      setDialog(null);
    } catch (err) {
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };
  const toggle = async () => {
    if (!confirm) return;

    setSaving(true);

    try {
      if (kind === 'size') {
        await size.setStatusForSize(confirm.id, !confirm.is_active);
      } else {
        await variant.setStatusForVariant(confirm.id, !confirm.is_active);
      }

      toast.info(
        `${singular.charAt(0).toUpperCase() + singular.slice(1)} ${confirm.is_active ? 'deactivated' : 'activated'
        } successfully.`
      );

      setConfirm(null);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;

    setSaving(true);
    try {
      if (kind === 'size') {
        await size.deleteSize(deleteTarget.id);
      } else {
        await variant.deleteVariant(deleteTarget.id);
      }

      toast.warning(`${singular.charAt(0).toUpperCase() + singular.slice(1)} deleted successfully.`);
      setDeleteTarget(null);
    } catch (e) {
      toast.error(errorText(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mm-page">
      <header className="mm-heading">
        <div>
          <p className="mm-eyebrow">PRODUCT CONFIGURATION</p>
          <h1>{title}</h1>
          <p>
            Manage {kind === 'size' ? 'standard product sizes and their dimensions' : 'product variants available during product configuration'}.
          </p>
        </div>
        <Button onClick={() => open('add')}>
          ＋ Add {singular}
        </Button>
      </header>

      <div className="mm-toolbar">
        <label className="mm-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={`Search ${singular} name${kind === 'size' ? ' or dimensions' : ''}…`}
            aria-label={`Search ${singular}s`}
          />
        </label>

        <select
          value={productType}
          onChange={e => setProductType(e.target.value as ProductType | 'ALL')}
          aria-label="Product type"
        >
          <option value="ALL">All product types</option>
          <option value="SOFA">Sofa</option>
          <option value="MATTRESS">Mattress</option>
        </select>

        <select
          value={status}
          onChange={e => setStatus(e.target.value as MasterStatus)}
          aria-label="Status filter"
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <div className="mm-panel">
        <div className="mm-panel-heading">
          <div>
            <h2>{title} records</h2>
            <p>Maintain records used across product configuration.</p>
          </div>
          <span className="mm-count">{records.length} records</span>
        </div>

        {error ? (
          <div className="mm-state mm-error">
            <strong>Unable to load {singular}s</strong>
            <span>{error}</span>
            <Button
              variant="secondary"
              onClick={() => void (kind === 'size' ? size.refresh() : variant.refresh())}
            >
              Retry
            </Button>
          </div>
        ) : loading ? (
          <div className="mm-state">
            Loading {singular} records…
          </div>
        ) : (
          <div className="mm-table-wrap">
            <table className="mm-table">
              <thead>
                <tr>
                  <th>{kind === 'size' ? 'Size name' : 'Variant name'}</th>
                  <th>Product type</th>
                  {kind === 'size' && <th>Dimensions</th>}
                  <th>Status</th>
                  <th>Last updated</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td
                      colSpan={kind === 'size' ? 6 : 5}
                      className="mm-empty"
                    >
                      <strong>No {singular}s found</strong>
                      <span>
                        Try changing your search or filters, or add a new {singular}.
                      </span>
                    </td>
                  </tr>
                ) : (
                  records.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong className="mm-record-name">{r.name}</strong>
                        <small>#{r.id}</small>
                      </td>

                      <td>
                        <span className="mm-type">
                          {r.product_type === 'SOFA' ? 'Sofa' : 'Mattress'}
                        </span>
                      </td>

                      {kind === 'size' && (
                        <td>
                          {('dimensions' in r && r.dimensions) || '—'}
                        </td>
                      )}

                      <td>
                        <span className={`mm-status ${r.is_active ? 'active' : 'inactive'}`}>
                          {r.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      <td>{dateText(r.updated_at)}</td>

                      <td>
                        <div className="mm-actions">
                          <button
                            type="button"
                            onClick={() => open('view', r)}
                            aria-label={`View ${r.name}`}
                          >
                            View
                          </button>

                          <button
                            type="button"
                            onClick={() => open('edit', r)}
                            aria-label={`Edit ${r.name}`}
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            className={r.is_active ? 'mm-deactivate' : 'mm-activate'}
                            onClick={() => setConfirm(r)}
                          >
                            {r.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            className="mm-delete"
                            onClick={() => setDeleteTarget(r)}
                            aria-label={`Delete ${r.name}`}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <footer className="mm-footer">
          <span>
            {loading ? 'Loading…' : `Showing ${records.length} ${singular} record${records.length === 1 ? '' : 's'}`}
          </span>
          <span>Changes are saved to the database.</span>
        </footer>
      </div>

      <Modal
        open={dialog !== null}
        onClose={close}
        title={dialog === 'view' ? `${title} details` : dialog === 'edit' ? `Edit ${singular}` : `Add ${singular}`}
      >
        {dialog === 'view' && selected ? (
          <div className="mm-view">
            <dl>
              <div>
                <dt>Name</dt>
                <dd>{selected.name}</dd>
              </div>

              <div>
                <dt>Product type</dt>
                <dd>{selected.product_type === 'SOFA' ? 'Sofa' : 'Mattress'}</dd>
              </div>

              {'dimensions' in selected && (
                <div>
                  <dt>Dimensions</dt>
                  <dd>{selected.dimensions || '—'}</dd>
                </div>
              )}

              <div>
                <dt>Status</dt>
                <dd>{selected.is_active ? 'Active' : 'Inactive'}</dd>
              </div>

              <div>
                <dt>Created</dt>
                <dd>{dateText(selected.created_at)}</dd>
              </div>

              <div>
                <dt>Last updated</dt>
                <dd>{dateText(selected.updated_at)}</dd>
              </div>
            </dl>

            <div className="mm-modal-actions">
              <Button variant="secondary" onClick={close}>Close</Button>
              <Button onClick={() => open('edit', selected)}>Edit {singular}</Button>
            </div>
          </div>
        ) : (
          <form className="mm-form" onSubmit={save}>
            <label>
              Name *
              <input
                autoFocus
                maxLength={80}
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder={kind === 'size' ? 'e.g. 3 Seater' : 'e.g. Deep Lounge'}
                disabled={saving}
              />
            </label>

            <label>
              Product type *
              <select
                value={form.product_type}
                onChange={e => setForm({ ...form, product_type: e.target.value as ProductType })}
                disabled={saving}
              >
                <option value="SOFA">Sofa</option>
                <option value="MATTRESS">Mattress</option>
              </select>
            </label>

            {kind === 'size' && (
              <label>
                Dimensions
                <input
                  maxLength={60}
                  value={form.dimensions}
                  onChange={e => setForm({ ...form, dimensions: e.target.value })}
                  placeholder="e.g. 84 W × 38 D × 32 H"
                  disabled={saving}
                />
                <small>Optional, up to 60 characters.</small>
              </label>
            )}

            <label className="mm-checkbox">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={e => setForm({ ...form, is_active: e.target.checked })}
                disabled={saving}
              />
              Active
            </label>

            {message && <p className="mm-form-error" role="alert">{message}</p>}

            <div className="mm-modal-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={close}
                disabled={saving}
              >
                Cancel
              </Button>

              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : dialog === 'edit' ? 'Save changes' : `Add ${singular}`}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={confirm !== null}
        onClose={() => !saving && setConfirm(null)}
        title={`${confirm?.is_active ? 'Deactivate' : 'Activate'} ${singular}`}
      >
        <div className="mm-confirm">
          <p>
            {confirm?.is_active
              ? `Deactivate “${confirm?.name}”? Existing orders and product references will be preserved.`
              : `Activate “${confirm?.name}”? It will be available for product configuration.`}
          </p>

          {message && <p className="mm-form-error" role="alert">{message}</p>}

          <div className="mm-modal-actions">
            <Button
              variant="secondary"
              onClick={() => setConfirm(null)}
              disabled={saving}
            >
              Cancel
            </Button>

            <Button onClick={() => void toggle()} disabled={saving}>
              {saving ? 'Updating…' : 'Confirm'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={deleteTarget !== null}
        onClose={() => !saving && setDeleteTarget(null)}
        title={`Delete ${singular}`}
      >
        <div className="mm-confirm">
          <p>
            Permanently delete “{deleteTarget?.name}”? This action cannot be undone.
          </p>
          <div className="mm-modal-actions">
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button onClick={() => void remove()} disabled={saving}>
              {saving ? 'Deleting…' : `Delete ${singular}`}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );}
  
