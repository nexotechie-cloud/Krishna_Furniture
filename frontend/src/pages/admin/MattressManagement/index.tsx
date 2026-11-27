import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useMattresses } from "./hooks/useMattresses";
import {
  mattressService,
  type MattressPayload,
  type MattressRecord,
} from "./services/mattressService";
import "./MattressManagement.css";
import { useToast } from "../../../components/common/Toast";
import ActionIcons from "../../../components/common/ActionIcons";
import Dropdown from "../../../components/common/Dropdown";
import { resolveSofaImageUrl as resolveImg } from "../../../api/sofaApi";
type DialogMode = "add" | "edit" | "view" | null;
const CATEGORY_OPTIONS = ["Latex", "Memory Foam", "Orthopedic", "Hybrid"];
const emptyForm = (): MattressPayload => ({
  product_code: "",
  name: "",
  category_name: "Latex",
  category_id: 0,
  size_id: 0,
  variant_id: 0,
  color_id: null,
  price: 0,
  stock_status: "IN_STOCK",
  status: "ACTIVE",
  warranty_months: 12,
  image_url: "",
  meta_description: "",
});
const money = (v: string | number) =>
  `₹${Number(v || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const messageOf = (e: unknown) => {
  const x = e as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  return (
    x.response?.data?.message || x.message || "Unable to complete the request."
  );
};
const stockLabel: Record<MattressRecord["stock_status"], string> = {
  IN_STOCK: "In stock",
  LOW_STOCK: "Low stock",
  OUT_OF_STOCK: "Out of stock",
  MADE_TO_ORDER: "Made to order",
};

export default function MattressManagement() {
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All categories");
  const [statusFilter, setStatusFilter] = useState("all");
  const {
    records,
    sizes,
    variants,
    colors,
    loading,
    error,
    refresh,
    create,
    update,
    setStatusFor,
    remove,
  } = useMattresses(search, statusFilter);
  const [dialog, setDialog] = useState<DialogMode>(null);
  const [selected, setSelected] = useState<MattressRecord | null>(null);
  const [form, setForm] = useState<MattressPayload>(emptyForm());
  const [nextCode, setNextCode] = useState("Generating…");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<{
    type: "status" | "delete";
    row: MattressRecord;
  } | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const filtered = useMemo(
    () =>
      records.filter(
        (r) =>
          categoryFilter === "All categories" ||
          (r.CategoryId?.name || "") === categoryFilter,
      ),
    [records, categoryFilter],
  );

  const openDialog = async (
    mode: Exclude<DialogMode, null>,
    row?: MattressRecord,
  ) => {
    setSelected(row || null);
    setForm(
      row
        ? {
            product_code: row.product_code,
            name: row.name,
            category_name: row.CategoryId?.name || CATEGORY_OPTIONS[0],
            category_id: row.category_id,
            size_id: row.size_id,
            variant_id: row.variant_id,
            color_id: row.color_id ?? null,
            price: Number(row.price),
            stock_status: row.stock_status,
            status: row.status,
            warranty_months: row.warranty_months,
            image_url: row.image_url || "",
            meta_description: row.meta_description || "",
          }
        : emptyForm(),
    );
    setImageFile(null);
    setImagePreview(resolveImg(row?.image_url));
    setFormError("");
    setDialog(mode);
    if (mode === "add") {
      try {
        setNextCode(await mattressService.nextProductCode());
      } catch {
        setNextCode("MAT-001");
      }
    }
  };

  const setField = <K extends keyof MattressPayload>(
    key: K,
    value: MattressPayload[K],
  ) => setForm((old) => ({ ...old, [key]: value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      !form.name.trim() ||
      !form.size_id ||
      !form.variant_id ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      setFormError(
        "Enter a mattress name, select size and variant, and provide a valid price.",
      );
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      let imageUrl = form.image_url || null;
      if (imageFile) imageUrl = await mattressService.uploadImage(imageFile);
      const payload = {
        ...form,
        image_url: imageUrl,
        product_code: dialog === "edit" ? form.product_code : nextCode,
      };
      if (dialog === "edit" && selected) await update(selected.id, payload);
      else await create(payload);
      setDialog(null);
      toast.success(
        dialog === "edit"
          ? "Mattress updated successfully."
          : "Mattress added successfully.",
      );
    } catch (err) {
      toast.error(messageOf(err));
    } finally {
      setSaving(false);
    }
  };

  const onImageFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (
      !["image/jpeg", "image/png", "image/gif", "image/webp"].includes(
        file.type,
      )
    ) {
      setFormError("Select a JPG, PNG, GIF, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Image must be 5 MB or smaller.");
      e.target.value = "";
      return;
    }
    setFormError("");
    setImageFile(file);
    setField("image_url", "");
    setImagePreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview("");
    setField("image_url", "");
    setFileKey((k) => k + 1);
    setFormError("");
  };

  const doConfirm = async () => {
    if (!confirm) return;
    try {
      if (confirm.type === "status") {
        await setStatusFor(
          confirm.row.id,
          confirm.row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
        );
        toast.info("Mattress status updated successfully.");
      } else {
        await remove(confirm.row.id);
        toast.warning("Mattress deleted successfully.");
      }
      setConfirm(null);
    } catch (e) {
      toast.error(messageOf(e));
      setConfirm(null);
    }
  };

  const selectedColor = colors.find((c) => c.id === form.color_id);

  return (
    <main className="mattress-management">
      <header className="mm-page-heading">
        <div>
          <h1>Mattress management</h1>
          <p>
            Manage mattress products, variants, colors, stock, pricing, and
            availability.
          </p>
        </div>
        <button
          className="mm-add-button"
          onClick={() => void openDialog("add")}
        >
          <span>Add mattress</span>
          <b aria-hidden="true">＋</b>
        </button>
      </header>

      <div className="mm-controls">
        <label className="mm-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mattresses..."
            aria-label="Search mattresses"
          />
        </label>
        <div className="mm-filters">
          <div className="mm-filter">
            <span>Category</span>
            <Dropdown
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: "All categories", label: "All categories" },
                ...CATEGORY_OPTIONS.map((c) => ({ value: c, label: c })),
              ]}
              ariaLabel="Filter by category"
            />
          </div>
          <div className="mm-filter">
            <span>Status</span>
            <Dropdown
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: "all", label: "All statuses" },
                { value: "active", label: "Active" },
                { value: "inactive", label: "Inactive" },
              ]}
              ariaLabel="Filter by status"
            />
          </div>
        </div>
      </div>

      {error ? (
        <div className="mm-empty">
          <p>{error}</p>
          <button className="mm-edit-button" onClick={() => void refresh()}>
            Retry
          </button>
        </div>
      ) : loading ? (
        <p className="mm-empty">Loading mattresses…</p>
      ) : filtered.length === 0 ? (
        <p className="mm-empty">No mattresses found.</p>
      ) : (
        <section className="mm-grid" aria-label="Mattresses">
          {filtered.map((row) => (
            <article className="mm-card" key={row.id}>
              <div
                className="mm-card-image"
                onClick={() => void openDialog("view", row)}
              >
                {row.image_url ? (
                  <img
                    src={resolveImg(row.image_url)}
                    alt={row.name}
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                  />
                ) : (
                  <div className="mm-image-placeholder">
                    <span>KRISHNA</span>
                  </div>
                )}
              </div>
              <div className="mm-card-content">
                <div className="mm-pill-row">
                  <span
                    className={`mm-pill ${row.status === "ACTIVE" ? "active" : "inactive"}`}
                  >
                    {row.status === "ACTIVE" ? "Active" : "Inactive"}
                  </span>
                  <span className={`mm-pill ${row.stock_status.toLowerCase()}`}>
                    {stockLabel[row.stock_status]}
                  </span>
                </div>
                <h2>{row.name}</h2>
                <p className="mm-card-price">{money(row.price)}</p>
                <dl className="mm-card-details">
                  <div>
                    <dt>Product ID</dt>
                    <dd>{row.product_code}</dd>
                  </div>
                  <div>
                    <dt>Category</dt>
                    <dd>{row.CategoryId?.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{row.SizeId?.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>Variant</dt>
                    <dd>{row.VariantId?.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>Color</dt>
                    <dd>
                      {row.ColorId ? (
                        <>
                          <i
                            className="mm-dot"
                            style={{ background: row.ColorId.hex_code }}
                          />{" "}
                          {row.ColorId.name}
                        </>
                      ) : (
                        "—"
                      )}
                    </dd>
                  </div>
                </dl>{" "}
                <ActionIcons
                  label={row.name}
                  className="mm-actions"
                  buttonClassName="mm-icon-button"
                  onView={() => void openDialog("view", row)}
                  onEdit={() => void openDialog("edit", row)}
                  onDelete={() => setConfirm({ type: "delete", row })}
                >
                  <button
                    type="button"
                    role="switch"
                    aria-checked={row.status === "ACTIVE"}
                    className={`toggle-switch ${row.status === "ACTIVE" ? "on" : "off"}`}
                    onClick={() => setConfirm({ type: "status", row })}
                    aria-label={`${row.status === "ACTIVE" ? "Deactivate" : "Activate"} ${row.name}`}
                    title={
                      row.status === "ACTIVE"
                        ? "Active (click to deactivate)"
                        : "Inactive (click to activate)"
                    }
                  >
                    <span className="toggle-knob" />
                  </button>
                </ActionIcons>
              </div>
            </article>
          ))}
        </section>
      )}
      <footer className="mm-footer">
        <span>
          Showing {filtered.length} of {records.length} mattresses
        </span>
      </footer>

      {dialog && (
        <div
          className="mm-overlay"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) setDialog(null);
          }}
        >
          <section
            className="mm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mm-dialog-title"
          >
            <button
              className="mm-close"
              onClick={() => !saving && setDialog(null)}
              aria-label="Close"
            >
              ×
            </button>
            <p className="mm-eyebrow">
              {dialog === "add"
                ? "NEW PRODUCT"
                : dialog === "edit"
                  ? "EDIT PRODUCT"
                  : "PRODUCT DETAILS"}
            </p>
            <h2 id="mm-dialog-title">
              {dialog === "view"
                ? selected?.name
                : dialog === "edit"
                  ? "Edit mattress"
                  : "Add a mattress"}
            </h2>

            {dialog === "view" && selected ? (
              <>
                {selected.image_url && (
                  <img
                    className="mm-view-image"
                    src={resolveImg(selected.image_url)}
                    alt={selected.name}
                  />
                )}
                <div className="mm-view-details">
                  <div>
                    <b>Product ID</b>
                    <span>{selected.product_code}</span>
                  </div>
                  <div>
                    <b>Category</b>
                    <span>{selected.CategoryId?.name || "—"}</span>
                  </div>
                  <div>
                    <b>Size</b>
                    <span>{selected.SizeId?.name || "—"}</span>
                  </div>
                  <div>
                    <b>Variant</b>
                    <span>{selected.VariantId?.name || "—"}</span>
                  </div>
                  <div>
                    <b>Color</b>
                    <span>
                      {selected.ColorId ? (
                        <>
                          <i
                            className="mm-dot"
                            style={{ background: selected.ColorId.hex_code }}
                          />{" "}
                          {selected.ColorId.name}
                        </>
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                  <div>
                    <b>Price</b>
                    <span>{money(selected.price)}</span>
                  </div>
                  <div>
                    <b>Stock</b>
                    <span>{stockLabel[selected.stock_status]}</span>
                  </div>
                  <div>
                    <b>Status</b>
                    <span>
                      {selected.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>
                <div className="mm-view-desc-box">
                  <b>Description</b>
                  <p>{selected.meta_description || "—"}</p>
                </div>
                <div className="mm-dialog-actions mm-center">
                  <button className="mm-cancel" onClick={() => setDialog(null)}>
                    Close
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={submit} className="mm-form">
                <div className="mm-form-grid">
                  <label className="mm-field">
                    <span>Product ID</span>
                    <input
                      value={dialog === "add" ? nextCode : form.product_code}
                      readOnly
                      disabled
                    />
                  </label>
                  <label className="mm-field">
                    <span>Mattress name</span>
                    <input
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={(e) => setField("name", e.target.value)}
                      placeholder="Enter product name"
                    />
                  </label>
                  <div className="mm-field">
                    <span>Category</span>
                    <Dropdown
                      value={form.category_name || "Latex"}
                      onChange={(v) => setField("category_name", v)}
                      options={CATEGORY_OPTIONS.map((c) => ({
                        value: c,
                        label: c,
                      }))}
                      ariaLabel="Category"
                    />
                  </div>
                  <div className="mm-field">
                    <span>Size</span>
                    <Dropdown
                      value={String(form.size_id || "")}
                      onChange={(v) => setField("size_id", Number(v))}
                      options={[
                        { value: "", label: "Select size" },
                        ...sizes.map((x) => ({
                          value: String(x.id),
                          label: x.name,
                        })),
                      ]}
                      ariaLabel="Size"
                    />
                  </div>
                  <div className="mm-field">
                    <span>Variant</span>
                    <Dropdown
                      value={String(form.variant_id || "")}
                      onChange={(v) => setField("variant_id", Number(v))}
                      options={[
                        { value: "", label: "Select variant" },
                        ...variants.map((x) => ({
                          value: String(x.id),
                          label: x.name,
                        })),
                      ]}
                      ariaLabel="Variant"
                    />
                  </div>
                  <div className="mm-field">
                    <span>Color</span>
                    <Dropdown
                      value={String(form.color_id || "")}
                      onChange={(v) =>
                        setField("color_id", v ? Number(v) : null)
                      }
                      options={[
                        { value: "", label: "Select color" },
                        ...colors.map((x) => ({
                          value: String(x.id),
                          label: x.name,
                        })),
                      ]}
                      ariaLabel="Color"
                    />
                  </div>
                  <label className="mm-field">
                    <span>Price</span>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.price || ""}
                      onChange={(e) =>
                        setField("price", Number(e.target.value))
                      }
                      placeholder="₹ 0"
                    />
                  </label>
                  <div className="mm-field">
                    <span>Stock status</span>
                    <Dropdown
                      value={form.stock_status}
                      onChange={(v) =>
                        setField(
                          "stock_status",
                          v as MattressPayload["stock_status"],
                        )
                      }
                      options={[
                        { value: "IN_STOCK", label: "In stock" },
                        { value: "LOW_STOCK", label: "Low stock" },
                        { value: "OUT_OF_STOCK", label: "Out of stock" },
                        { value: "MADE_TO_ORDER", label: "Made to order" },
                      ]}
                      ariaLabel="Stock status"
                    />
                  </div>
                  <div className="mm-field">
                    <span>Status</span>
                    <Dropdown
                      value={form.status}
                      onChange={(v) =>
                        setField("status", v as MattressPayload["status"])
                      }
                      options={[
                        { value: "ACTIVE", label: "Active" },
                        { value: "INACTIVE", label: "Inactive" },
                      ]}
                      ariaLabel="Status"
                    />
                  </div>

                  <div className="mm-image-field">
                    <div className="mm-upload-preview">
                      {imagePreview ? (
                        <>
                          <img src={imagePreview} alt="Preview" />
                          <button
                            type="button"
                            className="mm-remove-image"
                            onClick={removeImage}
                            aria-label="Remove image"
                            title="Remove image"
                          >
                            ×
                          </button>
                        </>
                      ) : (
                        <span aria-hidden="true">⇧</span>
                      )}
                    </div>
                    <div className="mm-image-inputs">
                      <label htmlFor="mm-image-url">Image URL</label>
                      <input
                        id="mm-image-url"
                        value={form.image_url || ""}
                        onChange={(e) => {
                          setField("image_url", e.target.value);
                          setImageFile(null);
                          setFileKey((k) => k + 1);
                          setImagePreview(resolveImg(e.target.value));
                        }}
                        placeholder="Paste an image URL"
                      />
                      <p>Or upload an image</p>
                      <label className="mm-file-picker">
                        Choose file
                        <input
                          key={fileKey}
                          type="file"
                          accept="image/*"
                          onChange={onImageFile}
                        />
                      </label>
                    </div>
                  </div>

                  <label className="mm-field mm-description">
                    <span>Description</span>
                    <textarea
                      rows={4}
                      maxLength={255}
                      value={form.meta_description || ""}
                      onChange={(e) =>
                        setField("meta_description", e.target.value)
                      }
                      placeholder="Describe materials, support, and comfort..."
                    />
                  </label>
                </div>
                {formError && (
                  <p className="mm-form-error" role="alert">
                    {formError}
                  </p>
                )}
                <div className="mm-dialog-actions">
                  <button
                    type="button"
                    className="mm-cancel"
                    onClick={() => setDialog(null)}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="mm-save" disabled={saving}>
                    {saving ? "Saving…" : "Save mattress"}
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}

      {confirm && (
        <div className="mm-overlay">
          <section className="mm-confirm-dialog">
            <h3>
              {confirm.type === "delete"
                ? "Delete mattress?"
                : "Change status?"}
            </h3>
            <p>
              {confirm.type === "delete"
                ? `Delete ${confirm.row.name}? This cannot be undone.`
                : `Are you sure you want to ${confirm.row.status === "ACTIVE" ? "deactivate" : "activate"} ${confirm.row.name}?`}
            </p>
            <div className="mm-dialog-actions">
              <button className="mm-cancel" onClick={() => setConfirm(null)}>
                Cancel
              </button>
              <button className="mm-save" onClick={() => void doConfirm()}>
                Confirm
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
