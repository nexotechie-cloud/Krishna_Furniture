import { useState } from "react";
import type { FormEvent } from "react";
import Button from "../../../components/common/Button";
import Modal from "../../../components/common/Modal";
import Dropdown from "../../../components/common/Dropdown";
import ActionIcons from "../../../components/common/ActionIcons";
import { useToast } from "../../../components/common/Toast";
import { useSizes, type MasterStatus } from "./hooks/useSizes";
import type {
  ProductType,
  SizePayload,
  SizeRecord,
} from "./services/sizeService";
import "../ColorMaster/ColorMaster.css";
import "./SizeMaster.css";

type DialogMode = "add" | "edit" | "view" | null;
type TypeFilter = ProductType | "ALL";

const STATUS_OPTIONS: { value: MasterStatus; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];
const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "SOFA", label: "Sofa" },
  { value: "MATTRESS", label: "Mattress" },
];
const TYPE_LABEL: Record<ProductType, string> = {
  SOFA: "Sofa",
  MATTRESS: "Mattress",
};

const getErrorMessage = (error: unknown) => {
  const candidate = error as {
    response?: { data?: { message?: string; errors?: string[] } };
    message?: string;
  };
  return (
    candidate?.response?.data?.message ||
    candidate?.response?.data?.errors?.join(", ") ||
    candidate?.message ||
    "Something went wrong. Please try again."
  );
};

const formatDate = (value?: string) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const emptyForm = {
  name: "",
  dimensions: "",
  product_type: "SOFA" as ProductType,
  is_active: true,
};

const SizeMaster = () => {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<MasterStatus>("all");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("ALL");
  const {
    records,
    loading,
    error,
    refresh,
    create,
    update,
    setStatusForSize,
    deleteSize,
  } = useSizes(search, status, typeFilter);

  const [dialog, setDialog] = useState<DialogMode>(null);
  const [selected, setSelected] = useState<SizeRecord | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<SizeRecord | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SizeRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openDialog = (mode: Exclude<DialogMode, null>, record?: SizeRecord) => {
    setSelected(record || null);
    setForm(
      record
        ? {
            name: record.name,
            dimensions: record.dimensions || "",
            product_type: record.product_type,
            is_active: record.is_active,
          }
        : emptyForm,
    );
    setFormError("");
    setDialog(mode);
  };

  const closeDialog = () => {
    if (!saving) setDialog(null);
  };

  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = form.name.trim();
    const dimensions = form.dimensions.trim();
    if (!name) {
      setFormError("Size name is required.");
      return;
    }
    if (name.length > 80) {
      setFormError("Size name must be 80 characters or fewer.");
      return;
    }
    if (dimensions.length > 60) {
      setFormError("Dimensions must be 60 characters or fewer.");
      return;
    }
    setSaving(true);
    setFormError("");
    const payload: SizePayload = {
      name,
      dimensions: dimensions || null,
      product_type: form.product_type,
      is_active: form.is_active,
    };
    try {
      if (dialog === "edit" && selected) {
        await update(selected.id, payload);
        toast.info("Size updated successfully.");
      } else {
        await create(payload);
        toast.success("Size added successfully.");
      }
      setDialog(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async () => {
    if (!confirmTarget) return;
    setConfirming(true);
    try {
      await setStatusForSize(confirmTarget.id, !confirmTarget.is_active);
      toast.info(
        `**${confirmTarget.name}** ${confirmTarget.is_active ? "has been set as In-Active" : "has been set as Active"} successfully.`,
      );
      setConfirmTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setConfirming(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteSize(deleteTarget.id);
      toast.success(`**${deleteTarget.name}** deleted successfully.`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="color-master">
      <header className="cm-page-heading">
        <div>
          <h1>Size Master</h1>
          <p>Add and manage sizes for your products.</p>
        </div>
        <Button onClick={() => openDialog("add")}>
          <span className="cm-plus" aria-hidden="true">
            ＋
          </span>{" "}
          Add size
        </Button>
      </header>

      <div className="cm-table-card">
        <div className="cm-toolbar">
          <label className="cm-search">
            <svg
              className="cm-search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="M21 21l-4.3-4.3" />
            </svg>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search sizes..."
              aria-label="Search sizes by name or dimensions"
            />
          </label>
          <div className="cm-filters">
            <div className="cm-status-filter">
              <span>Product type</span>
              <Dropdown
                value={typeFilter}
                onChange={setTypeFilter}
                options={TYPE_OPTIONS}
                ariaLabel="Filter sizes by product type"
              />
            </div>
            <div className="cm-status-filter">
              <span>Status</span>
              <Dropdown
                value={status}
                onChange={setStatus}
                options={STATUS_OPTIONS}
                ariaLabel="Filter sizes by status"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="cm-error-state">
            <p>{error}</p>
            <Button variant="secondary" onClick={() => void refresh()}>
              Try again
            </Button>
          </div>
        )}
        {!error && (
          <div className="cm-table-wrap">
            <table className="cm-table is-size">
              <thead>
                <tr>
                  <th>Size name</th>
                  <th>Dimensions</th>
                  <th>Product type</th>
                  <th>Status</th>
                  <th>Last updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6} className="cm-state-cell">
                      <span className="cm-spinner" /> Loading sizes…
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="cm-state-cell">
                      <strong>No sizes found</strong>
                      <span>Try a different search or add a new size.</span>
                    </td>
                  </tr>
                ) : (
                  records.map((row) => (
                    <tr key={row.id}>
                      <td data-label="Size name">
                        <strong className="cm-color-name">{row.name}</strong>
                      </td>
                      <td data-label="Dimensions" className="cm-wrap">
                        {row.dimensions || "—"}
                      </td>
                      <td data-label="Product type">
                        <span
                          className={`cm-type-pill is-${row.product_type.toLowerCase()}`}
                        >
                          {TYPE_LABEL[row.product_type]}
                        </span>
                      </td>
                      <td data-label="Status">
                        <span
                          className={`cm-status-pill ${row.is_active ? "is-active" : "is-inactive"}`}
                        >
                          {row.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td data-label="Last updated">
                        {formatDate(row.updated_at)}
                      </td>
                      <td data-label="Actions">
                        <ActionIcons
                          label={row.name}
                          onView={() => openDialog("view", row)}
                          onEdit={() => openDialog("edit", row)}
                          onDelete={() => setDeleteTarget(row)}
                        >
                          <button
                            type="button"
                            role="switch"
                            aria-checked={row.is_active}
                            className={`toggle-switch ${row.is_active ? "on" : "off"}`}
                            onClick={() => setConfirmTarget(row)}
                            aria-label={`${row.is_active ? "Deactivate" : "Activate"} ${row.name}`}
                            title={
                              row.is_active
                                ? "Active (click to deactivate)"
                                : "Inactive (click to activate)"
                            }
                          >
                            <span className="toggle-knob" />
                          </button>
                        </ActionIcons>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
        <footer className="cm-table-footer">
          <span>
            {loading
              ? "Loading records…"
              : `Showing ${records.length} of ${records.length} records`}
          </span>
          <span>Size changes are saved to the database.</span>
        </footer>
      </div>

      <Modal
        open={dialog !== null}
        onClose={closeDialog}
        title={
          dialog === "view"
            ? "Size details"
            : dialog === "edit"
              ? "Edit size"
              : "Add size"
        }
      >
        {dialog === "view" && selected ? (
          <div className="cm-view-details">
            <dl>
              <div>
                <dt>Size name</dt>
                <dd>{selected.name}</dd>
              </div>
              <div>
                <dt>Dimensions</dt>
                <dd>{selected.dimensions || "—"}</dd>
              </div>
              <div>
                <dt>Product type</dt>
                <dd>{TYPE_LABEL[selected.product_type]}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{selected.is_active ? "Active" : "Inactive"}</dd>
              </div>
              <div>
                <dt>Created</dt>
                <dd>{formatDate(selected.created_at)}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{formatDate(selected.updated_at)}</dd>
              </div>
            </dl>
            <div className="cm-modal-actions cm-modal-actions-center">
              <Button variant="secondary" onClick={closeDialog}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form className="cm-form" onSubmit={submitForm}>
            <label className="cm-field">
              <span>
                Size name <i>*</i>
              </span>
              <input
                autoFocus
                maxLength={80}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. King"
                disabled={saving}
              />
            </label>
            <label className="cm-field">
              <span>Dimensions</span>
              <input
                maxLength={60}
                value={form.dimensions}
                onChange={(event) =>
                  setForm({ ...form, dimensions: event.target.value })
                }
                placeholder="e.g. 72 x 78 in"
                disabled={saving}
              />
              <small>Optional. Up to 60 characters.</small>
            </label>
            <div className="cm-field">
              <span>
                Product type <i>*</i>
              </span>
              <div
                className="cm-segmented"
                role="radiogroup"
                aria-label="Product type"
              >
                {(["SOFA", "MATTRESS"] as ProductType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={form.product_type === type}
                    className={`cm-segment${form.product_type === type ? " is-selected" : ""}`}
                    onClick={() => setForm({ ...form, product_type: type })}
                    disabled={saving}
                  >
                    {TYPE_LABEL[type]}
                  </button>
                ))}
              </div>
            </div>
            <label className="cm-checkbox">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(event) =>
                  setForm({ ...form, is_active: event.target.checked })
                }
                disabled={saving}
              />
              <span>Active</span>
            </label>
            {formError && (
              <p className="cm-form-error" role="alert">
                {formError}
              </p>
            )}
            <div className="cm-modal-actions">
              <Button
                type="button"
                variant="secondary"
                onClick={closeDialog}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving
                  ? "Saving…"
                  : dialog === "edit"
                    ? "Save changes"
                    : "Add size"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={confirmTarget !== null}
        onClose={() => {
          if (!confirming) setConfirmTarget(null);
        }}
        title={`${confirmTarget?.is_active ? "Deactivate" : "Activate"} size`}
      >
        <div className="cm-confirm-content">
          <p>
            {confirmTarget?.is_active
              ? `Deactivate ${confirmTarget?.name}? It will no longer be available for new product configurations. Existing orders will remain unchanged.`
              : `Activate ${confirmTarget?.name}? It will be available for product configurations again.`}
          </p>
          <div className="cm-modal-actions">
            <Button
              variant="secondary"
              onClick={() => setConfirmTarget(null)}
              disabled={confirming}
            >
              Cancel
            </Button>
            <Button onClick={() => void toggleStatus()} disabled={confirming}>
              {confirming ? "Updating…" : "Confirm"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title="Delete size"
      >
        <div className="cm-confirm-content">
          <p>
            Permanently delete “{deleteTarget?.name}”? This action cannot be
            undone.
          </p>
          <div className="cm-modal-actions">
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => void confirmDelete()}
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
};

export default SizeMaster;
