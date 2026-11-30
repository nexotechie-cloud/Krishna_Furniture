import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { AxiosError } from "axios";
import {
  createSofa,
  getSofaColors,
  getSofas,
  resolveSofaImageUrl,
  updateSofa,
  updateSofaStatus,
} from "../../../api/sofaApi";
import type { SofaPayload } from "../../../api/sofaApi";
import "./SofaManagement.css";

type SofaColor = { id: number; name: string; hex_code: string };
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
  const [sofas, setSofas] = useState<Sofa[]>([]);
  const [colors, setColors] = useState<SofaColor[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    loadSofas();
  }, [loadSofas]);
  useEffect(() => {
    getSofaColors()
      .then((response) => setColors(response.data.data || []))
      .catch(() => setColors([]));
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch sofas on mount.
  useEffect(() => { loadSofas(); }, [loadSofas]);

  const visibleSofas = useMemo(
    () =>
      sofas.filter((sofa) => {
        const matchesStatus =
          statusFilter === "ALL" || sofa.status === statusFilter;
        const matchesSearch =
          `${sofa.name} ${sofa.model_code} ${sofa.description || ""}`
            .toLowerCase()
            .includes(search.toLowerCase());
        return matchesStatus && matchesSearch;
      }),
    [sofas, search, statusFilter],
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ ...emptyForm });
    setImageFiles([]);
    setRemoveImageIds([]);
    setImageUrl("");
    setImagePreview("");
    setError("");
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
    setSaving(true);
    setError("");
    setNotice("");
    try {
      if (editing) await updateSofa(editing.id, form, imageFiles, imageUrl, removeImageIds);
      else await createSofa(form, imageFiles, imageUrl);
      setModalOpen(false);
      setNotice(editing ? "Sofa model updated." : "Sofa model created.");
      await loadSofas();
    } catch (err) {
      const apiError = err as AxiosError<{ message?: string }>;
      setError(
        apiError.response?.data?.message || "Unable to save sofa model.",
      );
    } finally {
      setSaving(false);
    }
  };
  const toggleStatus = async (sofa: Sofa) => {
    const status = sofa.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await updateSofaStatus(sofa.id, status);
      setNotice(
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
    } finally {
      setSaving(false);
    }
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
      {(error || notice) && !modalOpen && (
        <div className={`sofa-alert ${error ? "is-error" : ""}`} role="status">
          {error || notice}
          <button
            onClick={() => {
              setError("");
              setNotice("");
            }}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}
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
      </div>
      {loading ? (
        <p className="sofa-empty">Loading sofa models…</p>
      ) : visibleSofas.length ? (
        <section className="sofa-grid" aria-label="Sofa models">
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
              <article className="sofa-card" key={sofa.id}>
                <div className="sofa-card-image">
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
                          onClick={() =>
                            setActiveImages({
                              ...activeImages,
                              [sofa.id]: index,
                            })
                          }
                          aria-label={`Show image ${index + 1}`}
                        >
                          <img src={resolveSofaImageUrl(photo.url)} alt="" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="sofa-card-content">
                  <div className="sofa-card-pills">
                    <span
                      className={`sofa-status-pill sofa-status-${sofa.status.toLowerCase()}`}
                    >
                      {sofa.status === "ACTIVE"
                        ? "Active"
                        : sofa.status === "INACTIVE"
                          ? "Inactive"
                          : "Draft"}
                    </span>
                    <span
                      className={`sofa-stock-pill sofa-stock-${(selectedVariant?.stock_status || sofa.stock_status || "IN_STOCK").toLowerCase().replaceAll("_", "-")}`}
                    >
                      {stockNames[
                        selectedVariant?.stock_status || sofa.stock_status
                      ] || "In stock"}
                    </span>
                  </div>
                  <h2>{sofa.name}</h2>
                  <p className="sofa-card-description">
                    {typeNames[sofa.sofa_type] || sofa.sofa_type} ·{" "}
                    {sofa.configuration_count} configurations
                  </p>
                  {sofa.Colors?.length ? (
                    <div
                      className="sofa-card-colors"
                      aria-label={`Available colors: ${sofa.Colors.map((color) => color.name).join(", ")}`}
                    >
                      {sofa.Colors.map((color) => (
                        <button
                          type="button"
                          key={color.id}
                          title={color.name}
                          aria-label={`Show ${color.name} variant`}
                          aria-pressed={selectedColorId === color.id}
                          className={
                            selectedColorId === color.id ? "is-active" : ""
                          }
                          style={{ backgroundColor: color.hex_code }}
                          onClick={() => {
                            setActiveColors({
                              ...activeColors,
                              [sofa.id]: color.id,
                            });
                            setActiveImages({ ...activeImages, [sofa.id]: 0 });
                          }}
                        />
                      ))}
                      <small>
                        {currentColor?.name ||
                          sofa.Colors.map((color) => color.name).join(", ")}
                      </small>
                    </div>
                  ) : null}
                  <p className="sofa-card-price">
                    From {rupees(selectedVariant?.price ?? sofa.starting_price)}
                  </p>
                  <div className="sofa-card-actions">
                    <button
                      className="sofa-edit-button"
                      onClick={() => openEdit(sofa)}
                    >
                      <span aria-hidden="true">✎</span> Edit
                    </button>
                    <button
                      className="sofa-toggle-button"
                      disabled={saving}
                      onClick={() => toggleStatus(sofa)}
                    >
                      {sofa.status === "ACTIVE" ? "Deactivate" : "Activate"}
                    </button>
                  </div>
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
            <form onSubmit={saveSofa} className="sofa-form">
              <div className="sofa-form-grid">
                <label>
                  Model name
                  <input
                    required
                    maxLength={120}
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. The Soma"
                  />
                </label>
                <label>
                  Type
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
                    }}
                    placeholder="₹ 0"
                  />
                </label>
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
                            onChange={(event) =>
                              updateVariant(variant.color_id, {
                                price: event.target.value === "" ? "" : Number(event.target.value),
                              })
                            }
                          />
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
                          Variant status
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
