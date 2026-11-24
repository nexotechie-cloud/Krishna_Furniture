import { useState } from "react";
import type { FormEvent } from "react";
import Button from "../../../components/common/Button";
import Modal from "../../../components/common/Modal";
import { useToast } from "../../../components/common/Toast";
import { useColors, type ColorStatusFilter } from "./hooks/useColors";
import type { ColorPayload, ColorRecord } from "./services/colorService";
import "./ColorMaster.css";
import ActionIcons from "../../../components/common/ActionIcons";
import Dropdown from "../../../components/common/Dropdown";
type DialogMode = "add" | "edit" | "view" | null;
const STATUS_OPTIONS: { value: ColorStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];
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
const ColorMaster = () => {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ColorStatusFilter>("all");
  const {
    colors,
    loading,
    error,
    refresh,
    create,
    update,
    setStatusForColor,
    deleteColorById,
  } = useColors(search, status);
  const { colors: allColors, refresh: refreshAllColors } = useColors("", "all");
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [selected, setSelected] = useState<ColorRecord | null>(null);
  const [form, setForm] = useState({
    name: "",
    hex_code: "#315C4A",
    is_active: true,
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<ColorRecord | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ColorRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const openDialog = (
    mode: Exclude<DialogMode, null>,
    record?: ColorRecord,
  ) => {
    setSelected(record || null);
    setForm(
      record
        ? {
            name: record.name,
            hex_code: record.hex_code,
            is_active: record.is_active,
          }
        : { name: "", hex_code: "#315C4A", is_active: true },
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
    const hex = form.hex_code.trim().toUpperCase();
    if (!name) {
      setFormError("Color name is required.");
      return;
    }
    if (name.length > 80) {
      setFormError("Color name must be 80 characters or fewer.");
      return;
    }
    if (!/^#[0-9A-F]{6}$/.test(hex)) {
      setFormError("Enter a valid 6-digit hex color, for example #315C4A.");
      return;
    }
    const duplicateHex = allColors.find(
      (c) =>
        c.hex_code.toUpperCase() === hex &&
        String(c.id) !== String(selected?.id),
    );
    if (duplicateHex) {
      toast.error(
        `Color code ${hex} is already used by "${duplicateHex.name}".`,
      );
      return;
    }
    setSaving(true);
    setFormError("");
    const payload: ColorPayload = {
      name,
      hex_code: hex,
      is_active: form.is_active,
    };
    try {
      if (dialog === "edit" && selected) {
        await update(selected.id, payload);
        toast.info("Color updated successfully.");
      } else {
        await create(payload);
        toast.success("Color added successfully.");
      }
      await refreshAllColors();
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
      await setStatusForColor(confirmTarget.id, !confirmTarget.is_active);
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
      await deleteColorById(deleteTarget.id);
      await refreshAllColors();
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
          <h1>Color Master</h1>
          <p>Add and manage colors for your products.</p>
        </div>
        <Button onClick={() => openDialog("add")}>
          <span className="cm-plus" aria-hidden="true">
            ＋
          </span>{" "}
          Add color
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
              placeholder="Search colors..."
              aria-label="Search colors by name or hex code"
            />
          </label>
          <div className="cm-status-filter">
            <span>Status</span>
            <Dropdown
              value={status}
              onChange={setStatus}
              options={STATUS_OPTIONS}
              ariaLabel="Filter colors by status"
            />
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
            <table className="cm-table">
              <thead>
                <tr>
                  <th>Color name</th>
                  <th>Color code</th>
                  <th>Status</th>
                  <th>Last updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} className="cm-state-cell">
                      <span className="cm-spinner" /> Loading colors…
                    </td>
                  </tr>
                ) : colors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="cm-state-cell">
                      <strong>No colors found</strong>
                      <span>Try a different search or add a new color.</span>
                    </td>
                  </tr>
                ) : (
                  colors.map((color) => (
                    <tr key={color.id}>
                     <td data-label="Color name">
                        <strong className="cm-color-name">{color.name}</strong>
                      </td>
                      <td data-label="Color code">
                        <span className="cm-hex-value">
                          <span
                            className="cm-swatch"
                            style={{
                              backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(
                                color.hex_code,
                              )
                                ? color.hex_code
                                : "#FFFFFF",
                            }}
                          />
                          {color.hex_code.toUpperCase()}
                        </span>
                      </td>
                      <td data-label="Status">
                        <span
                          className={`cm-status-pill ${color.is_active ? "is-active" : "is-inactive"}`}
                        >
                          {color.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td data-label="Last updated">
                        {formatDate(color.updated_at)}
                      </td>
                      <td data-label="Actions">
                        <ActionIcons
                          label={color.name}
                          onView={() => openDialog("view", color)}
                          onEdit={() => openDialog("edit", color)}
                          onDelete={() => setDeleteTarget(color)}
                        >
                          <button
                            type="button"
                            role="switch"
                            aria-checked={color.is_active}
                            className={`toggle-switch ${color.is_active ? "on" : "off"}`}
                            onClick={() => setConfirmTarget(color)}
                            aria-label={`${color.is_active ? "Deactivate" : "Activate"} ${color.name}`}
                            title={
                              color.is_active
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
              : `Showing ${colors.length} of ${colors.length} records`}
          </span>
          <span>Color changes are saved to the database.</span>
        </footer>
      </div>

      <Modal
        open={dialog !== null}
        onClose={closeDialog}
        title={
          dialog === "view"
            ? "Color details"
            : dialog === "edit"
              ? "Edit color"
              : "Add color"
        }
      >
        {dialog === "view" && selected ? (
          <div className="cm-view-details">
            <div
              className="cm-large-swatch"
              style={{ backgroundColor: selected.hex_code }}
            />
            <dl>
              <div>
                <dt>Color name</dt>
                <dd>{selected.name}</dd>
              </div>
              <div>
                <dt>Color code</dt>
                <dd>{selected.hex_code.toUpperCase()}</dd>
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
                Color name <i>*</i>
              </span>
              <input
                autoFocus
                maxLength={80}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. Forest Moss"
                disabled={saving}
              />
            </label>
            <label className="cm-field">
              <span>
                Color code <i>*</i>
              </span>
              <div className="cm-code-input">
                <input
                  type="color"
                  value={
                    /^#[0-9A-Fa-f]{6}$/.test(form.hex_code)
                      ? form.hex_code
                      : "#315C4A"
                  }
                  onChange={(event) =>
                    setForm({
                      ...form,
                      hex_code: event.target.value.toUpperCase(),
                    })
                  }
                  aria-label="Choose color"
                  disabled={saving}
                />
                <input
                  value={form.hex_code}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      hex_code: event.target.value.toUpperCase(),
                    })
                  }
                  placeholder="#315C4A"
                  maxLength={7}
                  spellCheck={false}
                  disabled={saving}
                />
              </div>
              <small>Use a 6-digit hexadecimal color code.</small>
            </label>
            <div className="cm-preview-row">
              <span>Preview</span>
              <div>
                <span
                  className="cm-swatch cm-preview-swatch"
                  style={{
                    backgroundColor: /^#[0-9A-Fa-f]{6}$/.test(form.hex_code)
                      ? form.hex_code
                      : "#FFFFFF",
                  }}
                />
                {form.name.trim() || "Color name"}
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
                    : "Add color"}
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
        title={`${confirmTarget?.is_active ? "Deactivate" : "Activate"} color`}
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
        title="Delete color"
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

export default ColorMaster;
