import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import api from "../../../api/axios";
import Button from "../../../components/common/Button";
import Modal from "../../../components/common/Modal";
import Dropdown from "../../../components/common/Dropdown";
import ActionIcons from "../../../components/common/ActionIcons";
import { useToast } from "../../../components/common/Toast";
import "../ColorMaster/ColorMaster.css";
import "./QualityMaster.css";

type Quality = { id: number; name: string; is_active: boolean };
type Dialog = "add" | "edit" | "view" | "delete" | null;
const empty = { name: "", is_active: true };
const message = (error: unknown) => (error as { response?: { data?: { message?: string } } }).response?.data?.message || "Unable to complete the quality request.";

export default function QualityMaster() {
  const toast = useToast();
  const [rows, setRows] = useState<Quality[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState<Dialog>(null);
  const [selected, setSelected] = useState<Quality | null>(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get("/sofas/qualities", { params: { search, status } });
      setRows(response.data.data || []);
      setError("");
    } catch (e) { setError(message(e)); }
    finally { setLoading(false); }
  }, [search, status]);
  useEffect(() => { void refresh(); }, [refresh]);
  const open = (mode: Dialog, row?: Quality) => {
    setSelected(row || null);
    setForm(row ? { name: row.name, is_active: row.is_active } : { ...empty });
    setFormError("");
    setDialog(mode);
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setFormError("Enter a quality name.");
      return;
    }
    setSaving(true);
    try {
      const payload = { ...form, name: form.name.trim() };
      if (dialog === "edit" && selected) await api.put(`/sofas/qualities/${selected.id}`, payload);
      else await api.post("/sofas/qualities", payload);
      toast.success(dialog === "edit" ? "Quality updated." : "Quality added.");
      setDialog(null);
      await refresh();
    } catch (e) { setFormError(message(e)); }
    finally { setSaving(false); }
  };
  const remove = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await api.delete(`/sofas/qualities/${selected.id}`);
      toast.success("Quality deleted.");
      setDialog(null);
      await refresh();
    } catch (e) { setFormError(message(e)); }
    finally { setSaving(false); }
  };
  const toggle = async (row: Quality) => {
    setSaving(true);
    try {
      await api.put(`/sofas/qualities/${row.id}`, { name: row.name, is_active: !row.is_active });
      toast.success("Quality status updated.");
      await refresh();
    } catch (e) { toast.error(message(e)); }
    finally { setSaving(false); }
  };
  return <section className="color-master quality-master">
    <header className="cm-page-heading">
      <div><h1>Quality Master</h1><p>Add and manage qualities available for sofas.</p></div>
      <Button onClick={() => open("add")}><span className="cm-plus">＋</span> Add quality</Button>
    </header>
    <div className="cm-table-card">
      <div className="cm-toolbar">
        <label className="cm-search"><span aria-hidden="true">⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search qualities..." aria-label="Search qualities" /></label>
        <div className="cm-status-filter"><span>Status</span><Dropdown value={status} onChange={setStatus} options={[{ value: "all", label: "All" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} ariaLabel="Filter qualities by status" /></div>
      </div>
      {error ? <div className="cm-error-state"><p>{error}</p><Button onClick={() => void refresh()}>Try again</Button></div> :
        <div className="cm-table-wrap"><table className="cm-table"><thead><tr><th>Quality name</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{loading ? <tr><td colSpan={3} className="cm-state-cell">Loading qualities…</td></tr> :
            !rows.length ? <tr><td colSpan={3} className="cm-state-cell">No qualities found.</td></tr> :
            rows.map(row => <tr key={row.id}>
              <td data-label="Quality name"><strong className="cm-color-name">{row.name}</strong></td>
              <td data-label="Status"><span className={`cm-status-pill ${row.is_active ? "is-active" : "is-inactive"}`}>{row.is_active ? "Active" : "Inactive"}</span></td>
              <td data-label="Actions"><ActionIcons label={row.name} onView={() => open("view", row)} onEdit={() => open("edit", row)} onDelete={() => open("delete", row)}>
                <button type="button" role="switch" aria-checked={row.is_active} aria-label={`Toggle ${row.name}`} className={`toggle-switch ${row.is_active ? "on" : "off"}`} disabled={saving} onClick={() => void toggle(row)}><span className="toggle-knob" /></button>
              </ActionIcons></td>
            </tr>)}</tbody></table></div>}
      <footer className="cm-table-footer">Showing {rows.length} records</footer>
    </div>
    <Modal open={dialog !== null} onClose={() => { if (!saving) setDialog(null); }} title={dialog === "add" ? "Add quality" : dialog === "edit" ? "Edit quality" : dialog === "delete" ? "Delete quality" : "Quality details"}>
      {dialog === "view" && selected ? <div className="cm-view-details"><dl><div><dt>Name</dt><dd>{selected.name}</dd></div><div><dt>Status</dt><dd>{selected.is_active ? "Active" : "Inactive"}</dd></div></dl><Button onClick={() => setDialog(null)}>Close</Button></div> :
       dialog === "delete" ? <div><p>Delete {selected?.name}?</p>{formError && <p role="alert">{formError}</p>}<div className="cm-modal-actions"><Button variant="secondary" onClick={() => setDialog(null)}>Cancel</Button><Button disabled={saving} onClick={() => void remove()}>Delete</Button></div></div> :
       <form className="cm-form" onSubmit={save}>
         <label className="cm-field"><span>Quality name *</span><input autoFocus maxLength={80} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Enter quality name" /></label>
         <label className="cm-field"><span>Status</span><Dropdown value={form.is_active ? "active" : "inactive"} onChange={v => setForm({ ...form, is_active: v === "active" })} options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} ariaLabel="Quality status" /></label>
         {formError && <p role="alert">{formError}</p>}
         <div className="cm-modal-actions"><Button type="button" variant="secondary" onClick={() => setDialog(null)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save quality"}</Button></div>
       </form>}
    </Modal>
  </section>;
}
