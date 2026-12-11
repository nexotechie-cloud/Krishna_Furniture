import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { AxiosError } from "axios";
import {
  createSofa,
  getSofaColors,
  getSofaSizes,
  getSofaVariants,
  getSofas,
  resolveSofaImageUrl,
  updateSofa,
  updateSofaStatus,
  archiveSofa,
} from "../../../api/sofaApi";
import type { SofaPayload } from "../../../api/sofaApi";
import { useToast } from "../../../components/common/Toast";
import Dropdown from "../../../components/common/Dropdown";
import ActionIcons from "../../../components/common/ActionIcons";
import "../MattressManagement/MattressManagement.css";
import "./SofaManagement.css";

type SofaColor = { id: number; name: string; hex_code: string };
type SofaVariantOption = { id: number; name: string };
type SofaSizeOption = { id: number; name: string; dimensions?: string | null };
type VariantImage = { id?: number; url: string };
type SofaVariant = {
  color_id: number;
  price: string | number;
  stock_status: string;
  status: string;
  images: VariantImage[];
};
type Sofa = {
  id: number;
  model_code: string;
  name: string;
  sofa_type: string;
  variant_id: number;
  size_id: number;
  VariantId?: SofaVariantOption | null;
  SizeId?: SofaSizeOption | null;
  description?: string;
  starting_price: string | number;
  status: string;
  stock_status: string;
  color_ids: number[];
  Colors?: (SofaColor & {
    SofaColor?: { price: number; stock_status: string; status: string };
  })[];
  color_variants?: SofaVariant[];
  default_images?: VariantImage[];
  configuration_count: number;
  image_url?: string | null;
};
type FormVariant = {
  color_id: number;
  price: number | "";
  stock_status: string;
  status: string;
  images: File[];
};
type SofaForm = SofaPayload;
const emptyForm: SofaForm = {
  name: "",
  sofa_type: "2_SEATER",
  variant_id: 0,
  size_id: 0,
  starting_price: 0,
  status: "DRAFT",
  stock_status: "IN_STOCK",
  color_ids: [],
  color_variants: [],
  description: "",
};
const typeNames: Record<string, string> = {
  "2_SEATER": "2 Seater",
  "3_SEATER": "3 Seater",
  "5_SEATER": "5 Seater",
  L_SHAPE: "L-Shape",
  CHAISE: "Chaise",
};
const stockNames: Record<string, string> = {
  IN_STOCK: "In stock",
  LOW_STOCK: "Low stock",
  OUT_OF_STOCK: "Out of stock",
};
const rupees = (value: string | number) =>
  `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const SofaManagement = () => {
  const toast = useToast();
  const [sofas, setSofas] = useState<Sofa[]>([]);
  const [colors, setColors] = useState<SofaColor[]>([]);
  const [variants, setVariants] = useState<SofaVariantOption[]>([]);
  const [sizes, setSizes] = useState<SofaSizeOption[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Sofa | null>(null);
  const [form, setForm] = useState<SofaForm>(emptyForm);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [removeImageIds, setRemoveImageIds] = useState<number[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [imagePreview, setImagePreview] = useState("");
  const [activeColors, setActiveColors] = useState<Record<number, number>>({});
  const [activeImages, setActiveImages] = useState<Record<number, number>>({});
  const [filePreviews, setFilePreviews] = useState<Map<File, string>>(
    new Map(),
  );
  const [viewing, setViewing] = useState<Sofa | null>(null);
  const [deleting, setDeleting] = useState<Sofa | null>(null);

  useEffect(
    () => () => {
      if (imagePreview.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    },
    [imagePreview],
  );
  useEffect(() => {
    const next = new Map<File, string>();
    [
      ...form.color_variants.flatMap((variant) => variant.images),
      ...imageFiles,
    ].forEach((file) => next.set(file, URL.createObjectURL(file)));
    setFilePreviews(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
  }, [form.color_variants, imageFiles]);
  const loadSofas = useCallback(async () => {
    setLoading(true);
    try {
      const response = await getSofas();
      setSofas(response.data.data || []);
    } catch (err) {
      const apiError = err as AxiosError<{ message?: string }>;
      setError(
        apiError.response?.data?.message ||
          "Unable to load sofa models. Check the server connection.",
      );
      toast.error(apiError.response?.data?.message || "Unable to load sofa models. Check the server connection.");
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    getSofaSizes()
      .then((response) => setSizes(response.data.data || []))
      .catch(() => {
        setSizes([]);
        toast.error("Unable to load sofa sizes from Size Master.");
      });
  }, [toast]);
  useEffect(() => {
    loadSofas();
  }, [loadSofas]);
  useEffect(() => {
    getSofaColors()
      .then((response) => setColors(response.data.data || []))
      .catch(() => setColors([]));
  }, [toast]);
  useEffect(() => {
    getSofaVariants()
      .then((response) => setVariants(response.data.data || []))
      .catch(() => {
        setVariants([]);
        toast.error("Unable to load sofa variants from Variant Master.");
      });
  }, [toast]);

  const selectedVariantId = (sofa: Sofa) =>
    Number(sofa.variant_id || sofa.VariantId?.id || (variants.length === 1 ? variants[0].id : 0));
  const selectedVariantName = (sofa: Sofa) =>
    sofa.VariantId?.name || variants.find((item) => item.id === selectedVariantId(sofa))?.name || "—";
  const selectedSizeId = (sofa: Sofa) =>
    Number(sofa.size_id || sofa.SizeId?.id || (sizes.length === 1 ? sizes[0].id : 0));
  const selectedSizeName = (sofa: Sofa) =>
    sofa.SizeId?.name || sizes.find((item) => item.id === selectedSizeId(sofa))?.name || "—";

  const visibleSofas = useMemo(
    () =>
      sofas.filter((sofa) => {
        const matchesStatus =
          statusFilter === "ALL" || sofa.status === statusFilter;
        const matchesCategory = categoryFilter === "ALL" || sofa.sofa_type === categoryFilter;
        const matchesSearch =
          `${sofa.name} ${sofa.model_code} ${sofa.description || ""}`
            .toLowerCase()
            .includes(search.toLowerCase());
        return matchesStatus && matchesCategory && matchesSearch;
      }),
    [sofas, search, statusFilter, categoryFilter],
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setImageFiles([]);
    setRemoveImageIds([]);
    setImageUrl("");
    setImagePreview("");
    setError("");
    setValidationErrors({});
    setModalOpen(true);
  };
  const openEdit = (sofa: Sofa) => {
    const colorIds =
      sofa.color_ids || sofa.Colors?.map((color) => color.id) || [];
    const variants =
      sofa.color_variants ||
      colorIds.map((colorId) => {
        const color = sofa.Colors?.find((item) => item.id === colorId);
        return {
          color_id: colorId,
          price: color?.SofaColor?.price ?? sofa.starting_price,
          stock_status: color?.SofaColor?.stock_status || sofa.stock_status,
          status: color?.SofaColor?.status || "DRAFT",
          images: [],
        };
      });
    setEditing(sofa);
    setForm({
      name: sofa.name,
      sofa_type: sofa.sofa_type,
      variant_id: selectedVariantId(sofa),
      size_id: selectedSizeId(sofa),
      starting_price: Number(sofa.starting_price),
      status: sofa.status,
      stock_status: sofa.stock_status || "IN_STOCK",
      color_ids: colorIds,
      color_variants: variants.map((variant) => ({
        ...variant,
        price: Number(variant.price),
        images: [],
      })),
      description: sofa.description || "",
    });
    setImageFiles([]);
    setRemoveImageIds([]);
    setImageUrl(
      sofa.image_url && /^https?:\/\//i.test(sofa.image_url)
        ? sofa.image_url
        : "",
    );
    setImagePreview(resolveSofaImageUrl(sofa.image_url));
    setError("");
    setValidationErrors({});
    setModalOpen(true);
  };
  const closeModal = () => {
    
    if (!saving) setModalOpen(false);
  };
  const toggleColor = (colorId: number, checked: boolean) => {
    const colorIds = checked
      ? [...form.color_ids, colorId]
      : form.color_ids.filter((id) => id !== colorId);
    const existing = form.color_variants.find(
      (variant) => variant.color_id === colorId,
    );
    const color_variants = checked
      ? [
          ...form.color_variants.filter(
            (variant) => variant.color_id !== colorId,
          ),
          existing || {
            color_id: colorId,
            price: Number(form.starting_price),
            stock_status: form.stock_status,
            status: "DRAFT",
            images: [],
          },
        ]
      : form.color_variants.filter((variant) => variant.color_id !== colorId);
    setForm({ ...form, color_ids: colorIds, color_variants });
    if (checked) {
      setValidationErrors((current) => ({ ...current, color_ids: "" }));
      if (validationErrors.color_ids) setError("");
    }
  };
  const updateVariant = (colorId: number, changes: Partial<FormVariant>) =>
    setForm({
      ...form,
      color_variants: form.color_variants.map((variant) =>
        variant.color_id === colorId ? { ...variant, ...changes } : variant,
      ),
    });
  const removeSavedImage = (imageId?: number) => {
    if (imageId) setRemoveImageIds((current) => [...new Set([...current, imageId])]);
  };
  const saveSofa = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!form.name.trim()) nextErrors.name = "Enter a sofa name.";
    if (!form.variant_id) nextErrors.variant_id = "Select a variant.";
    if (!form.size_id) nextErrors.size_id = "Select a size.";
    if (form.starting_price === "" || !Number.isFinite(Number(form.starting_price)) || Number(form.starting_price) < 0) nextErrors.starting_price = "Enter a valid starting price of 0 or more.";
    if (!form.color_ids.length) nextErrors.color_ids = "Select at least one color.";
    form.color_variants.forEach((variant) => {
      if (variant.price === "" || !Number.isFinite(Number(variant.price)) || Number(variant.price) < 0) nextErrors[`price-${variant.color_id}`] = `Enter a valid price for ${colors.find((color) => color.id === variant.color_id)?.name || "this color"}.`;
    });
    setValidationErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      const message = Object.values(nextErrors)[0];
      setError(message);
      toast.error(message);
      return;
    }
    setSaving(true);
    setError("");
    try {
      if (editing) await updateSofa(editing.id, form, imageFiles, imageUrl, removeImageIds);
      else await createSofa(form, imageFiles, imageUrl);
      setModalOpen(false);
      toast.success(editing ? "Sofa model updated." : "Sofa model created.");
      await loadSofas();
    } catch (err) {
      const apiError = err as AxiosError<{ message?: string }>;
      setError(
        apiError.response?.data?.message || "Unable to save sofa model.",
      );
      toast.error(apiError.response?.data?.message || "Unable to save sofa model.");
    } finally {
      setSaving(false);
    }
  };
  const toggleStatus = async (sofa: Sofa) => {
    const status = sofa.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setError("");
    setSaving(true);
    try {
      await updateSofaStatus(sofa.id, status);
      toast.info(
        status === "ACTIVE"
          ? `${sofa.name} activated.`
          : `${sofa.name} deactivated.`,
      );
      await loadSofas();
    } catch (err) {
      const apiError = err as AxiosError<{ message?: string }>;
      setError(
        apiError.response?.data?.message || "Unable to update sofa status.",
      );
      toast.error(apiError.response?.data?.message || "Unable to update sofa status.");
    } finally {
      setSaving(false);
    }
  };
  const deleteSofa = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await archiveSofa(deleting.id);
      toast.warning("Sofa model deleted successfully.");
      setDeleting(null);
      await loadSofas();
    } catch (err) {
      const apiError = err as AxiosError<{ message?: string }>;
      toast.error(apiError.response?.data?.message || "Unable to delete sofa model.");
    } finally { setSaving(false); }
  };
  const getActiveVariant = (sofa: Sofa) => {
    const variants = sofa.color_variants || [];
    return (
      variants.find((variant) => variant.color_id === activeColors[sofa.id]) ||
      variants[0]
    );
  };

  return (
    <main className="sofa-management">
      <header className="sofa-page-heading">
        <div>
          <h1>Sofa management</h1>
          <p>Manage models, availability, and product details.</p>
        </div>
        <button className="sofa-add-button" onClick={openCreate}>
          <span>Add sofa</span>
          <b aria-hidden="true">＋</b>
        </button>
      </header>
      <div className="sofa-controls">
        <label className="sofa-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sofa models..."
            aria-label="Search sofa models"
          />
        </label>
        <div className="sofa-filters">
        <label className="sofa-status-filter">
          <span>Status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter sofas by status"
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="DRAFT">Draft</option>
          </select>
        </label>
        <label className="sofa-status-filter"><span>Category</span><Dropdown value={categoryFilter} onChange={setCategoryFilter} options={[{value:"ALL",label:"All categories"},{value:"2_SEATER",label:"2 Seater"},{value:"3_SEATER",label:"3 Seater"},{value:"5_SEATER",label:"5 Seater"},{value:"L_SHAPE",label:"L-Shape"},{value:"CHAISE",label:"Chaise"}]} ariaLabel="Filter sofas by category" /></label>
        </div>
      </div>
      {loading ? (
        <p className="sofa-empty">Loading sofa models…</p>
      ) : error && !modalOpen ? (
        <div className="sofa-empty" role="alert">{error}<button className="sofa-edit-button" onClick={() => { setError(""); void loadSofas(); }}>Retry</button></div>
      ) : visibleSofas.length ? (
        <section className="mm-grid sofa-grid" aria-label="Sofa models">
          {visibleSofas.map((sofa) => {
            const variant = getActiveVariant(sofa);
            const selectedColorId = activeColors[sofa.id] ?? variant?.color_id;
            const selectedVariant =
              sofa.color_variants?.find(
                (item) => item.color_id === selectedColorId,
              ) || variant;
            const photos = selectedVariant?.images.length
              ? selectedVariant.images
              : sofa.default_images || [];
            const currentPhoto =
              photos[activeImages[sofa.id] || 0]?.url || sofa.image_url;
            const currentColor = sofa.Colors?.find(
              (color) => color.id === selectedColorId,
            );
            return (
              <article className="mm-card sofa-card" key={sofa.id}>
                <div className="mm-card-image sofa-card-image" role="button" tabIndex={0} onClick={() => setViewing(sofa)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") setViewing(sofa); }} aria-label={`View ${sofa.name}`}>
                  {currentPhoto ? (
                    <img
                      src={resolveSofaImageUrl(currentPhoto)}
                      alt={`${sofa.name}${currentColor ? ` in ${currentColor.name}` : ""}`}
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  ) : (
                    <div
                      className={`sofa-image-placeholder sofa-image-${sofa.sofa_type.toLowerCase().replace("_", "-")}`}
                      aria-label={`${sofa.name} image unavailable`}
                    >
                      <span>KRISHNA</span>
                    </div>
                  )}
                    {photos.length > 1 && (
                    <div
                      className="sofa-card-thumbnails"
                      aria-label={`${currentColor?.name || "Color"} images`}
                    >
                      {photos.map((photo, index) => (
                        <button
                          type="button"
                          key={photo.id || `${photo.url}-${index}`}
                          className={
                            (activeImages[sofa.id] || 0) === index
                              ? "is-active"
                              : ""
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            setActiveImages({
                              ...activeImages,
                              [sofa.id]: index,
                            });
                          }}
                          aria-label={`Show image ${index + 1}`}
                        >
                          <img src={resolveSofaImageUrl(photo.url)} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="mm-card-content sofa-card-content">
                  <div className="mm-pill-row">
                    <span
                      className={`mm-pill ${sofa.status === "ACTIVE" ? "active" : "inactive"}`}
                    >
                      {sofa.status === "ACTIVE"
                        ? "Active"
                        : sofa.status === "INACTIVE"
                          ? "Inactive"
                          : "Draft"}
                    </span>
                    <span
                      className={`mm-pill ${(selectedVariant?.stock_status || sofa.stock_status || "IN_STOCK").toLowerCase()}`}
                    >
                      {stockNames[
                        selectedVariant?.stock_status || sofa.stock_status
                      ] || "In stock"}
                    </span>
                  </div>
                  <h2>{sofa.name}</h2>
                  <p className="mm-card-price sofa-card-price">
                    {rupees(selectedVariant?.price ?? sofa.starting_price)}
                  </p>
                  <dl className="mm-card-details sofa-mm-details">
                    <div><dt>Model ID</dt><dd>{sofa.model_code}</dd></div>
                    <div><dt>Category</dt><dd>{typeNames[sofa.sofa_type] || sofa.sofa_type}</dd></div>
                    <div><dt>Variant</dt><dd>{selectedVariantName(sofa)}</dd></div>
                    <div><dt>Size</dt><dd>{selectedSizeName(sofa)}</dd></div>
                    {sofa.Colors?.length ? <div><dt>Color</dt><dd className="sofa-color-cell">{currentColor && <i className="mm-dot" style={{ background: currentColor.hex_code }} />}<Dropdown value={String(selectedColorId || "")} onChange={(value) => { setActiveColors({ ...activeColors, [sofa.id]: Number(value) }); setActiveImages({ ...activeImages, [sofa.id]: 0 }); }} options={sofa.Colors.map((color) => ({ value: String(color.id), label: color.name }))} ariaLabel={`Select ${sofa.name} color`} /></dd></div> : null}
                  </dl>
                  <ActionIcons label={sofa.name} className="mm-actions sofa-actions" buttonClassName="mm-icon-button" onView={() => setViewing(sofa)} onEdit={() => openEdit(sofa)} onDelete={() => setDeleting(sofa)}>
                    <button type="button" role="switch" aria-checked={sofa.status === "ACTIVE"} className={`toggle-switch ${sofa.status === "ACTIVE" ? "on" : "off"}`} disabled={saving} onClick={() => void toggleStatus(sofa)} aria-label={`${sofa.status === "ACTIVE" ? "Deactivate" : "Activate"} ${sofa.name}`} title={sofa.status === "ACTIVE" ? "Active (click to deactivate)" : "Inactive (click to activate)"}><span className="toggle-knob" /></button>
                  </ActionIcons>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <div className="sofa-empty">
          {sofas.length
            ? "No sofa models match your search or status."
            : "No sofa models yet. Add your first sofa model."}
        </div>
      )}
      <footer className="sofa-footer">Showing {visibleSofas.length} of {sofas.length} sofas</footer>
      {viewing && (() => {
        const variant = getActiveVariant(viewing);
        const colorId = activeColors[viewing.id] ?? variant?.color_id;
        const selected = viewing.color_variants?.find((item) => item.color_id === colorId) || variant;
        const photos = selected?.images.length ? selected.images : viewing.default_images || [];
        const current = photos[activeImages[viewing.id] || 0]?.url || viewing.image_url;
        const color = viewing.Colors?.find((item) => item.id === colorId);
        return (
          <div className="mm-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewing(null); }}>
            <section className="mm-dialog" role="dialog" aria-modal="true" aria-labelledby="sofa-view-title">
              <button className="mm-close" onClick={() => setViewing(null)} aria-label="Close">×</button>
              <p className="mm-eyebrow">PRODUCT DETAILS</p>
              <h2 id="sofa-view-title">{viewing.name}</h2>
              {current && <img className="mm-view-image" src={resolveSofaImageUrl(current)} alt={viewing.name} />}
              {photos.length > 1 && <div className="sofa-view-thumbnails">{photos.map((photo, index) => <button type="button" className={(activeImages[viewing.id] || 0) === index ? "is-active" : ""} key={photo.id || `${photo.url}-${index}`} onClick={() => setActiveImages({ ...activeImages, [viewing.id]: index })} aria-label={`Show image ${index + 1}`}><img src={resolveSofaImageUrl(photo.url)} alt={`Sofa image ${index + 1}`} /></button>)}</div>}
              <div className="mm-view-details">
                <div><b>Model ID</b><span>{viewing.model_code}</span></div>
                <div><b>Category</b><span>{typeNames[viewing.sofa_type] || viewing.sofa_type}</span></div>
                <div><b>Variant</b><span>{selectedVariantName(viewing)}</span></div>
                <div><b>Size</b><span>{selectedSizeName(viewing)}</span></div>
                <div><b>Color</b><span>{color ? <><i className="mm-dot" style={{ background: color.hex_code }} />{color.name}</> : "—"}</span></div>
                <div><b>Price</b><span>{rupees(selected?.price ?? viewing.starting_price)}</span></div>
                <div><b>Stock</b><span>{stockNames[selected?.stock_status || viewing.stock_status] || "In stock"}</span></div>
                <div><b>Status</b><span>{viewing.status === "ACTIVE" ? "Active" : viewing.status === "INACTIVE" ? "Inactive" : "Draft"}</span></div>
              </div>
              <div className="mm-view-desc-box"><b>Description</b><p>{viewing.description || "—"}</p></div>
            </section>
          </div>
        );
      })()}
      {deleting && <div className="sofa-modal-backdrop"><section className="sofa-modal sofa-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="sofa-delete-title"><h2 id="sofa-delete-title">Delete sofa model?</h2><p>Delete {deleting.name}? This action cannot be undone.</p><div className="sofa-form-actions"><button className="sofa-cancel-button" onClick={() => setDeleting(null)} disabled={saving}>Cancel</button><button className="sofa-save-button" onClick={() => void deleteSofa()} disabled={saving}>{saving ? "Deleting…" : "Delete sofa"}</button></div></section></div>}

      {modalOpen && (
        <div
          className="sofa-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeModal();
          }}
        >
          <section
            className="sofa-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sofa-modal-title"
          >
            <button
              className="sofa-modal-close"
              type="button"
              onClick={closeModal}
              aria-label="Close"
            >
              ×
            </button>
            <p className="sofa-modal-eyebrow">
              {editing ? "EDIT PRODUCT" : "NEW PRODUCT"}
            </p>
            <h2 id="sofa-modal-title">
              {editing ? "Edit sofa model" : "Add a sofa model"}
            </h2>
            {error && (
              <div className="sofa-modal-error" role="alert">
                {error}
              </div>
            )}
            <form onSubmit={saveSofa} className="sofa-form" noValidate>
              <div className="sofa-form-grid">
                <label>
                  Model name
                  <input
                    required
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => { setForm({ ...form, name: e.target.value }); setValidationErrors((current) => ({ ...current, name: "" })); if (validationErrors.name) setError(""); }}
                    placeholder="e.g. The Soma"
                    aria-invalid={Boolean(validationErrors.name)}
                  />
                  {validationErrors.name && <small className="sofa-field-error">{validationErrors.name}</small>}
                </label>
                <label>
                  Category
                  <select
                    value={form.sofa_type}
                    onChange={(e) =>
                      setForm({ ...form, sofa_type: e.target.value })
                    }
                  >
                    <option value="2_SEATER">2 Seater</option>
                    <option value="3_SEATER">3 Seater</option>
                    <option value="5_SEATER">5 Seater</option>
                    <option value="L_SHAPE">L-Shape</option>
                    <option value="CHAISE">Chaise</option>
                  </select>
                </label>
                <label>
                  Starting price
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    onKeyDown={(event) => {
                      if (["e", "E", "+", "-"].includes(event.key)) event.preventDefault();
                    }}
                    onWheel={(event) => { event.preventDefault(); event.currentTarget.blur(); }}
                    value={form.starting_price}
                    onChange={(e) => {
                      const starting_price = e.target.value === "" ? "" : Number(e.target.value);
                      setForm({
                        ...form,
                        starting_price,
                        color_variants: form.color_variants.map((variant) => ({
                          ...variant,
                          price:
                            variant.price === Number(form.starting_price)
                              ? starting_price
                              : variant.price,
                        })),
                      });
                      setValidationErrors((current) => ({ ...current, starting_price: "" }));
                      if (validationErrors.starting_price) setError("");
                    }}
                    placeholder="₹ 0"
                    aria-invalid={Boolean(validationErrors.starting_price)}
                  />
                  {validationErrors.starting_price && <small className="sofa-field-error">{validationErrors.starting_price}</small>}
                </label>
                <div className="sofa-field"><span>Variant</span><Dropdown value={String(form.variant_id || "")} onChange={(value) => { setForm({ ...form, variant_id: Number(value) }); setValidationErrors((current) => ({ ...current, variant_id: "" })); if (validationErrors.variant_id) setError(""); }} options={[{ value: "", label: variants.length ? "Select variant" : "No active sofa variants" }, ...variants.map((variant) => ({ value: String(variant.id), label: variant.name }))]} ariaLabel="Variant" />{validationErrors.variant_id && <small className="sofa-field-error">{validationErrors.variant_id}</small>}</div>
                <div className="sofa-field"><span>Size</span><Dropdown value={String(form.size_id || "")} onChange={(value) => { setForm({ ...form, size_id: Number(value) }); setValidationErrors((current) => ({ ...current, size_id: "" })); if (validationErrors.size_id) setError(""); }} options={[{ value: "", label: sizes.length ? "Select size" : "No active sofa sizes" }, ...sizes.map((size) => ({ value: String(size.id), label: size.dimensions ? `${size.name} · ${size.dimensions}` : size.name }))]} ariaLabel="Size" />{validationErrors.size_id && <small className="sofa-field-error">{validationErrors.size_id}</small>}</div>
                <label>
                  Status
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value })
                    }
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </label>
                <fieldset className="sofa-color-field">
                  <legend>
                    Available colors <span>(select all that apply)</span>
                  </legend>
                  {colors.length ? (
                    <div className="sofa-color-options">
                      {colors.map((color) => (
                        <label
                          key={color.id}
                          className={
                            form.color_ids.includes(color.id)
                              ? "is-selected"
                              : ""
                          }
                        >
                          <input
                            type="checkbox"
                            checked={form.color_ids.includes(color.id)}
                            onChange={(event) =>
                              toggleColor(color.id, event.target.checked)
                            }
                          />
                          <span
                            className="sofa-color-swatch"
                            style={{ backgroundColor: color.hex_code }}
                          />
                          <span>{color.name}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <p className="sofa-no-colors">
                      No active colors found in Color Master. Add colors there,
                      then reopen this form.
                    </p>
                  )}
                  {validationErrors.color_ids && <p className="sofa-field-error" role="alert">{validationErrors.color_ids}</p>}
                </fieldset>
                {form.color_variants.map((variant) => {
                  const color = colors.find(
                    (item) => item.id === variant.color_id,
                  );
                  const savedImages =
                    editing?.color_variants?.find(
                      (item) => item.color_id === variant.color_id,
                    )?.images || [];
                  return (
                    <section
                      className="sofa-variant-editor"
                      key={variant.color_id}
                    >
                      <header>
                        <span
                          className="sofa-color-swatch"
                          style={{ backgroundColor: color?.hex_code }}
                        />
                        {color?.name || "Color"} variant
                        <button
                          type="button"
                          className="sofa-remove-color"
                          onClick={() => toggleColor(variant.color_id, false)}
                          aria-label={`Remove ${color?.name || "color"}`}
                        >
                          −
                        </button>
                      </header>
                      <div className="sofa-variant-fields">
                        <label>
                          Price
                          <input
                            required
                            type="number"
                            min="0"
                            step="0.01"
                            inputMode="decimal"
                            onKeyDown={(event) => {
                              if (["e", "E", "+", "-"].includes(event.key)) event.preventDefault();
                            }}
                            onWheel={(event) => { event.preventDefault(); event.currentTarget.blur(); }}
                            value={variant.price}
                            onChange={(event) => {
                              updateVariant(variant.color_id, { price: event.target.value === "" ? "" : Number(event.target.value) });
                              setValidationErrors((current) => ({ ...current, [`price-${variant.color_id}`]: "" }));
                              if (validationErrors[`price-${variant.color_id}`]) setError("");
                            }}
                          />
                          {validationErrors[`price-${variant.color_id}`] && <small className="sofa-field-error">{validationErrors[`price-${variant.color_id}`]}</small>}
                        </label>
                        <label>
                          Stock status
                          <select
                            value={variant.stock_status}
                            onChange={(event) =>
                              updateVariant(variant.color_id, {
                                stock_status: event.target.value,
                              })
                            }
                          >
                            <option value="IN_STOCK">In stock</option>
                            <option value="LOW_STOCK">Low stock</option>
                            <option value="OUT_OF_STOCK">Out of stock</option>
                          </select>
                        </label>
                        <label>
                          Color Status
                          <select
                            value={variant.status}
                            onChange={(event) =>
                              updateVariant(variant.color_id, {
                                status: event.target.value,
                              })
                            }
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="DRAFT">Draft</option>
                          </select>
                        </label>
                      </div>
                      <div className="sofa-variant-upload">
                        <span>
                          <b>＋</b>
                          <strong>Add {color?.name || "color"} images</strong>
                          <small>
                            Choose multiple JPG, PNG, GIF, or WebP images · up
                            to 5 MB each
                          </small>
                        </span>
                        <label className="sofa-default-picker">
                          Choose image
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/gif,image/webp"
                            multiple
                            onChange={(event) => {
                            const added = Array.from(event.target.files || []);
                            const tooLarge = added.find(
                              (image) => image.size > 5 * 1024 * 1024,
                            );
                            if (tooLarge) {
                              setError(`${tooLarge.name} is larger than 5 MB.`);
                              toast.error(`${tooLarge.name} is larger than 5 MB.`);
                              event.target.value = "";
                              return;
                            }
                            const selectedCount = form.color_variants.reduce(
                              (count, item) => count + item.images.length,
                              imageFiles.length,
                            );
                            if (selectedCount + added.length > 20) {
                              setError(
                                "Upload no more than 20 new images per sofa.",
                              );
                              toast.error("Upload no more than 20 new images per sofa.");
                              event.target.value = "";
                              return;
                            }
                            setError("");
                            updateVariant(variant.color_id, {
                              images: [...variant.images, ...added],
                            });
                            event.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      <div className="sofa-variant-gallery">
                    {savedImages.filter((image) => !removeImageIds.includes(Number(image.id))).map((image, index) => (
                          <div key={image.id || image.url}>
                            <img
                              src={resolveSofaImageUrl(image.url)}
                              alt={`${color?.name || "Color"} sofa ${index + 1}`}
                            />
                        <button
                          type="button"
                          onClick={() => removeSavedImage(image.id)}
                          aria-label={`Remove saved ${color?.name || "color"} image ${index + 1}`}
                        >×</button>
                          </div>
                        ))}
                        {variant.images.map((image, index) => (
                          <div key={`${image.name}-${index}`}>
                            <img
                              src={filePreviews.get(image) || ""}
                              alt={image.name}
                            />
                            <button
                              type="button"
                              onClick={() =>
                                updateVariant(variant.color_id, {
                                  images: variant.images.filter(
                                    (_, fileIndex) => fileIndex !== index,
                                  ),
                                })
                              }
                              aria-label={`Remove ${image.name}`}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </section>
                  );
                })}
                <label className="sofa-stock-default">
                  Default stock status for sofas without a color variant
                  <select
                    value={form.stock_status}
                    onChange={(e) =>
                      setForm({ ...form, stock_status: e.target.value })
                    }
                  >
                    <option value="IN_STOCK">In stock</option>
                    <option value="LOW_STOCK">Low stock</option>
                    <option value="OUT_OF_STOCK">Out of stock</option>
                  </select>
                </label>
                <div className="sofa-image-field">
                  <div className="sofa-default-upload-copy">
                    <span className="sofa-upload-icon">⇧</span>
                    <strong>Default sofa images</strong>
                    <small>
                      Upload multiple images that can be used when no color is
                      selected.
                    </small>
                    <label className="sofa-default-picker">
                      Choose image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp"
                        multiple
                        onChange={(event) => {
                          const added = Array.from(event.target.files || []);
                          const tooLarge = added.find(
                            (image) => image.size > 5 * 1024 * 1024,
                          );
                          if (tooLarge) {
                            setError(`${tooLarge.name} is larger than 5 MB.`);
                            toast.error(`${tooLarge.name} is larger than 5 MB.`);
                            event.target.value = "";
                            return;
                          }
                          const selectedCount = form.color_variants.reduce(
                            (count, item) => count + item.images.length,
                            imageFiles.length,
                          );
                          if (selectedCount + added.length > 20) {
                            setError(
                              "Upload no more than 20 new images per sofa.",
                            );
                            toast.error("Upload no more than 20 new images per sofa.");
                            event.target.value = "";
                            return;
                          }
                          setError("");
                          setImageFiles([...imageFiles, ...added]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  <div className="sofa-image-inputs">
                    <label htmlFor="sofa-image-url">
                      Or use a default image URL
                    </label>
                    <input
                      id="sofa-image-url"
                      type="url"
                      value={imageUrl}
                      onChange={(e) => {
                        setImageUrl(e.target.value);
                        setImagePreview(
                          e.target.value
                            ? resolveSofaImageUrl(e.target.value)
                            : "",
                        );
                      }}
                      placeholder="Paste an image URL"
                    />
                    {imagePreview && (
                      <img
                        className="sofa-default-url-preview"
                        src={imagePreview}
                        alt="Default image preview"
                      />
                    )}
                  </div>
                  <div className="sofa-default-gallery">
                    {(editing?.default_images || []).filter((image) => !removeImageIds.includes(Number(image.id))).map((image, index) => (
                      <div key={image.id || image.url}>
                        <img
                          src={resolveSofaImageUrl(image.url)}
                          alt={`Default sofa ${index + 1}`}
                        />
                        <button
                          type="button"
                          onClick={() => removeSavedImage(image.id)}
                          aria-label={`Remove saved default image ${index + 1}`}
                        >×</button>
                      </div>
                    ))}
                    {imageFiles.map((image, index) => (
                      <div key={`${image.name}-${image.lastModified}-${index}`}>
                        <img
                          src={filePreviews.get(image) || ""}
                          alt={image.name}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setImageFiles(
                              imageFiles.filter(
                                (_, fileIndex) => fileIndex !== index,
                              ),
                            )
                          }
                          aria-label={`Remove ${image.name}`}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <label className="sofa-description-field">
                  Description
                  <textarea
                    maxLength={5000}
                    value={form.description}
                    onChange={(e) =>
                      setForm({ ...form, description: e.target.value })
                    }
                    placeholder="Describe the form and comfort..."
                  />
                </label>
              </div>
              <p className="sofa-image-note">
                Choose each color’s price, stock, and images. Uploads are saved
                with this sofa model.
              </p>
              <div className="sofa-form-actions">
                <button
                  className="sofa-cancel-button"
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  className="sofa-save-button"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save sofa"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default SofaManagement;
