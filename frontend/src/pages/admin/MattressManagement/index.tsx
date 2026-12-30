import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";

import { useMattresses } from "./hooks/useMattresses";
import {
  mattressService,
  type MattressPayload,
  type MattressRecord,
  type MasterOption,
} from "./services/mattressService";
import "./MattressManagement.css";
import { useToast } from "../../../components/common/Toast";
import ActionIcons from "../../../components/common/ActionIcons";
import Dropdown from "../../../components/common/Dropdown";
import { resolveSofaImageUrl as resolveImg } from "../../../api/sofaApi";
type DialogMode = "add" | "edit" | "view" | null;
const CATEGORY_OPTIONS = ["4", "5", "6", "12"];
const emptyForm = (): MattressPayload => ({
  product_code: "",
  name: "",
  category_name: "",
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

type MediaDraft = { key: string; url: string; file?: File; isVideo: boolean };
type SpecRow = { label: string; value: string };
type MediaExtras = {
  images?: { url: string }[];
  size_ids?: number[];
  specs?: SpecRow[];
  color_variants?: {
    color_id: number;
    size_ids?: number[];
    images?: { url: string }[];
  }[];
};
let mediaSeq = 0;
const isVideoUrl = (url: string) => /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
const toMedia = (url: string): MediaDraft => ({
  key: `m${++mediaSeq}`,
  url,
  isVideo: isVideoUrl(url),
});
const getRowMedia = (row: MattressRecord) => {
  const list =
    (row as MattressRecord & MediaExtras).images?.map((i) => i.url) ?? [];
  return list.length ? list : row.image_url ? [row.image_url] : [];
};
const STOCK_OPTIONS = Object.entries(stockLabel).map(([value, label]) => ({
  value,
  label,
}));
type ColorVariantItem = {
  color_id: number;
  name: string;
  hex_code: string;
  price: string | number;
  stock_status: MattressRecord["stock_status"];
  images: string[];
};

const getColorOptions = (row: MattressRecord): ColorVariantItem[] => {
  const extended = row as MattressRecord & {
    Colors?: { id: number; name: string; hex_code: string }[];
    color_variants?: {
      color_id: number;
      price: string | number;
      stock_status: MattressRecord["stock_status"];
      images?: { url: string }[];
    }[];
  };

  if (extended.Colors?.length) {
    return extended.Colors.map((c) => {
      const match = extended.color_variants?.find((v) => v.color_id === c.id);
      return {
        color_id: c.id,
        name: c.name,
        hex_code: c.hex_code,
        price: match?.price ?? row.price,
        stock_status: match?.stock_status ?? row.stock_status,
        images: match?.images?.length
          ? match.images.map((img) => img.url)
          : getRowMedia(row),
      };
    });
  }

  if (row.ColorId) {
    return [
      {
        color_id: row.ColorId.id,
        name: row.ColorId.name,
        hex_code: row.ColorId.hex_code,
        price: row.price,
        stock_status: row.stock_status,
        images: getRowMedia(row),
      },
    ];
  }

  return [];
};
function CardVideo({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"paused" | "loading" | "playing">(
    "paused",
  );

  const toggle = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    const video = ref.current;
    if (!video) return;
    if (video.paused) {
      setState("loading");
      video.play().catch(() => setState("paused"));
    } else video.pause();
  };

  return (
    <>
      <video
        ref={ref}
        src={`${src}#t=0.1`}
        muted
        playsInline
        preload="metadata"
        onClick={toggle}
        onPlaying={() => setState("playing")}
        onWaiting={() => setState("loading")}
        onPause={() => setState("paused")}
      />
      <button
        type="button"
        className={`mm-play ${state}`}
        onClick={toggle}
        aria-label={state === "paused" ? "Play video" : "Pause video"}
      >
        {state !== "loading" && (
          <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
            <path
              d={
                state === "playing"
                  ? "M7 5h4v14H7zM13 5h4v14h-4z"
                  : "M8 5v14l11-7z"
              }
            />
          </svg>
        )}
      </button>
    </>
  );
}
function SizeChips({
  options,
  value,
  onChange,
}: {
  options: MasterOption[];
  value: number[];
  onChange: (ids: number[]) => void;
}) {
  return (
    <div className="mm-chips">
      {options.map((s) => {
        const id = Number(s.id);
        const on = value.includes(id);
        return (
          <label key={id} className={`mm-chip ${on ? "on" : ""}`}>
            <input
              type="checkbox"
              checked={on}
              onChange={() =>
                onChange(on ? value.filter((x) => x !== id) : [...value, id])
              }
            />
            {s.name}
          </label>
        );
      })}
    </div>
  );
}

function SpecFields({
  rows,
  onChange,
}: {
  rows: SpecRow[];
  onChange: (rows: SpecRow[]) => void;
}) {
  const edit = (i: number, patch: Partial<SpecRow>) =>
    onChange(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  return (
    <div className="mm-field mm-description">
      <span>Spec</span>
      {rows.map((r, i) => (
        <div className="mm-spec-row" key={i}>
          <input
            placeholder="Field name"
            maxLength={60}
            value={r.label}
            onChange={(e) => edit(i, { label: e.target.value })}
          />
          <input
            placeholder="Value"
            maxLength={200}
            value={r.value}
            onChange={(e) => edit(i, { value: e.target.value })}
          />
          <button
            type="button"
            aria-label="Delete spec"
            onClick={() => onChange(rows.filter((_, n) => n !== i))}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
            </svg>
          </button>
        </div>
      ))}
      <button
        type="button"
        className="mm-edit-button"
        onClick={() => onChange([...rows, { label: "", value: "" }])}
      >
        + Add spec
      </button>
    </div>
  );
}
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
  const [activeColors, setActiveColors] = useState<Record<number, number>>({});
  const [activeImages, setActiveImages] = useState<Record<number, number>>({});

  type MattressColorVariant = {
    color_id: number;
    price: number;
    stock_status: MattressPayload["stock_status"];
    media: MediaDraft[];
    size_ids: number[];
  };

  const [selectedColorIds, setSelectedColorIds] = useState<number[]>([]);
  const [colorVariants, setColorVariants] = useState<MattressColorVariant[]>(
    [],
  );

  const toggleColor = (colorId: number, checked: boolean) => {
    setSelectedColorIds((prev) =>
      checked ? [...prev, colorId] : prev.filter((id) => id !== colorId),
    );
    setColorVariants((prev) => {
      if (!checked) return prev.filter((v) => v.color_id !== colorId);
      if (prev.some((v) => v.color_id === colorId)) return prev;
      return [
        ...prev,
        {
          color_id: colorId,
          size_ids: [],
          price: Number(form.price) || 0,
          stock_status: form.stock_status,
          media: [],
        },
      ];
    });
  };

  const updateColorVariant = (
    colorId: number,
    changes: Partial<MattressColorVariant>,
  ) => {
    setColorVariants((prev) =>
      prev.map((v) => (v.color_id === colorId ? { ...v, ...changes } : v)),
    );
  };

  const [baseMedia, setBaseMedia] = useState<MediaDraft[]>([]);
  const [urlInputs, setUrlInputs] = useState<Record<string, string>>({});
  const [noColor, setNoColor] = useState(false);
  const [sizeIds, setSizeIds] = useState<number[]>([]);
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [viewColorId, setViewColorId] = useState<number | null>(null);
  const [viewIndex, setViewIndex] = useState(0);
  const sizeNames = (row: MattressRecord, colorId?: number) => {
    const extra = row as MattressRecord & MediaExtras;
    const ids =
      extra.color_variants?.find((v) => v.color_id === colorId)?.size_ids ??
      extra.size_ids;
    return (
      ids
        ?.map((id) => sizes.find((s) => Number(s.id) === id)?.name)
        .filter(Boolean)
        .join(", ") ||
      row.SizeId?.name ||
      "—"
    );
  };
  const hasColors = colorVariants.length > 0;
  const showDetails = noColor || hasColors;
  const blobUrls = useRef(new Set<string>());

  useEffect(() => {
    if (dialog) return;
    blobUrls.current.forEach((u) => URL.revokeObjectURL(u));
    blobUrls.current.clear();
  }, [dialog]);
  useEffect(() => {
    const urls = blobUrls.current;
    return () => urls.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const editMedia = (
    colorId: number | null,
    fn: (m: MediaDraft[]) => MediaDraft[],
  ) => {
    if (colorId === null) setBaseMedia(fn);
    else
      setColorVariants((prev) =>
        prev.map((v) =>
          v.color_id === colorId ? { ...v, media: fn(v.media) } : v,
        ),
      );
  };

  const addFiles = (
    colorId: number | null,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    const valid = files.filter(
      (f) =>
        /^(image\/(jpeg|png|gif|webp)|video\/(mp4|webm|quicktime))$/.test(
          f.type,
        ) && f.size <= (f.type.startsWith("video/") ? 50 : 5) * 1024 * 1024,
    );
    setFormError(
      valid.length < files.length
        ? "Some files were skipped. Images: max 5 MB. Videos (MP4, WebM, MOV): max 50 MB."
        : "",
    );
    const drafts = valid.map((file) => {
      const url = URL.createObjectURL(file);
      blobUrls.current.add(url);
      return {
        key: `m${++mediaSeq}`,
        url,
        file,
        isVideo: file.type.startsWith("video/"),
      };
    });
    editMedia(colorId, (m) => [...m, ...drafts]);
  };

  const removeMedia = (colorId: number | null, item: MediaDraft) => {
    if (item.file) {
      URL.revokeObjectURL(item.url);
      blobUrls.current.delete(item.url);
    }
    editMedia(colorId, (m) => m.filter((x) => x.key !== item.key));
  };

  const renderPicker = (colorId: number | null, media: MediaDraft[]) => {
    const id = String(colorId ?? "base");
    const addUrl = () => {
      const url = urlInputs[id]?.trim();
      if (!url) return;
      editMedia(colorId, (m) => [...m, toMedia(url)]);
      setUrlInputs((p) => ({ ...p, [id]: "" }));
    };
    return (
      <div className="mm-picker">
        <div className="mm-thumbs">
          {media.map((m) => {
            const src = m.file ? m.url : resolveImg(m.url);
            return (
              <div className="mm-thumb" key={m.key}>
                {m.isVideo ? (
                  <video src={src} muted playsInline />
                ) : (
                  <img src={src} alt="" />
                )}
                <button
                  type="button"
                  aria-label="Remove media"
                  onClick={() => removeMedia(colorId, m)}
                >
                  ×
                </button>
              </div>
            );
          })}
          <label className="mm-thumb mm-thumb-add">
            + Upload
            <input
              type="file"
              accept="image/*,video/*"
              multiple
              onChange={(e) => addFiles(colorId, e)}
            />
          </label>
        </div>
        <div className="mm-url-row">
          <input
            value={urlInputs[id] ?? ""}
            placeholder="Paste image or video URL"
            onChange={(e) =>
              setUrlInputs((p) => ({ ...p, [id]: e.target.value }))
            }
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addUrl();
              }
            }}
          />
          <button type="button" className="mm-edit-button" onClick={addUrl}>
            Add
          </button>
        </div>
      </div>
    );
  };

  const renderMedia = (row: MattressRecord, list: string[]) => {
    if (!list.length)
      return (
        <div className="mm-image-placeholder">
          <span>KRISHNA</span>
        </div>
      );
    const index = (activeImages[row.id] ?? 0) % list.length;
    const url = list[index];
    const step = (delta: number) => (e: { stopPropagation: () => void }) => {
      e.stopPropagation();
      setActiveImages((p) => ({
        ...p,
        [row.id]: (index + delta + list.length) % list.length,
      }));
    };
    return (
      <>
        {isVideoUrl(url) ? (
          <CardVideo key={url} src={resolveImg(url)} />
        ) : (
          <img key={url} src={resolveImg(url)} alt={row.name} />
        )}
        {list.length > 1 && (
          <>
            <button
              type="button"
              className="mm-nav prev"
              aria-label="Previous"
              onClick={step(-1)}
            >
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button
              type="button"
              className="mm-nav next"
              aria-label="Next"
              onClick={step(1)}
            >
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </>
        )}
      </>
    );
  };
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
    const extras = row as (MattressRecord & MediaExtras) | undefined;
    const options = (row ? getColorOptions(row) : []).sort(
      (a, b) =>
        Number(b.color_id === row?.color_id) -
        Number(a.color_id === row?.color_id),
    );
    setBaseMedia(row ? getRowMedia(row).map(toMedia) : []);
    setUrlInputs({});
    setViewColorId(row ? (activeColors[row.id] ?? null) : null);
    setViewIndex(0);
    const rowSizes = extras?.size_ids?.length
      ? extras.size_ids
      : row
        ? [Number(row.size_id)]
        : [];
    setSizeIds(rowSizes);
    setSpecs(extras?.specs ?? []);
    setNoColor(Boolean(row) && options.length === 0);
    setSelectedColorIds(options.map((c) => c.color_id));
    setColorVariants(
      options.map((c, i) => {
        const saved = extras?.color_variants
          ?.find((v) => v.color_id === c.color_id)
          ?.images?.map((m) => m.url);
        return {
          color_id: c.color_id,
          price: Number(c.price),
          size_ids:
            extras?.color_variants?.find((v) => v.color_id === c.color_id)
              ?.size_ids ?? rowSizes,
          stock_status: c.stock_status,
          media: (saved ?? (i === 0 && row ? getRowMedia(row) : [])).map(
            toMedia,
          ),
        };
      }),
    );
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
      !form.variant_id ||
      !Number.isFinite(Number(form.price)) ||
      Number(form.price) < 0
    ) {
      setFormError(
        "Enter a mattress name, select size and variant, and provide a valid price.",
      );
      return;
    }

    if (!showDetails) {
      setFormError("Select a color or No color.");
      return;
    }
    if (colorVariants.some((v) => !v.price)) {
      setFormError("Enter a price for each color.");
      return;
    }
    const sizeLists = hasColors
      ? colorVariants.map((v) => v.size_ids)
      : [sizeIds];
    if (sizeLists.some((list) => !list.length)) {
      setFormError("Select at least one size.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const upload = async (list: MediaDraft[]) => {
        const out: { url: string }[] = [];
        for (const m of list)
          out.push({
            url: m.file ? await mattressService.uploadImage(m.file) : m.url,
          });
        return out;
      };
      const images = hasColors ? [] : await upload(baseMedia);
      const color_variants = [];
      for (const { media, ...v } of colorVariants)
        color_variants.push({ ...v, images: await upload(media) });
      const cover = [
        ...images,
        ...color_variants.flatMap((v) => v.images),
      ].find((i) => !isVideoUrl(i.url));
      const first = color_variants[0];
      const payload = {
        ...form,
        size_ids: [...new Set(sizeLists.flat())],
        size_id: sizeLists[0][0],
        specs: specs.filter((s) => s.label.trim() && s.value.trim()),
        price: first?.price ?? form.price,
        stock_status: first?.stock_status ?? form.stock_status,
        color_id: first?.color_id ?? null,
        color_ids: color_variants.map((v) => v.color_id),
        color_variants,
        images,
        image_url: cover?.url ?? null,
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

  const viewOptions = selected ? getColorOptions(selected) : [];
  const viewColor =
    viewOptions.find((c) => c.color_id === viewColorId) ?? viewOptions[0];
  const viewPhotos = !selected
    ? []
    : viewColor?.images.length
      ? viewColor.images
      : getRowMedia(selected);
  const viewUrl = viewPhotos[viewIndex] ?? viewPhotos[0];
  const viewSpecs =
    (selected as (MattressRecord & MediaExtras) | null)?.specs ?? [];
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
            <span>Thickness</span>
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
          {filtered.map((row) => {
            const colorOptions = getColorOptions(row);
            const selectedColorId =
              activeColors[row.id] ??
              colorOptions[0]?.color_id ??
              row.color_id ??
              null;
            const currentColor =
              colorOptions.find((c) => c.color_id === selectedColorId) ||
              colorOptions[0];
            const photos = currentColor?.images.length
              ? currentColor.images
              : getRowMedia(row);
            const currentStock = currentColor?.stock_status || row.stock_status;
            const currentPrice = currentColor?.price ?? row.price;

            return (
              <article className="mm-card" key={row.id}>
                <div
                  className="mm-card-image"
                  onClick={() => void openDialog("view", row)}
                >
                  {renderMedia(row, photos)}
                  <span className={`mm-badge ${currentStock.toLowerCase()}`}>
                    {stockLabel[currentStock]}
                  </span>
                </div>
                <div className="mm-card-content">
                  <h2>{row.name}</h2>
                  <p className="mm-card-price">{money(currentPrice)}</p>
                  <dl className="mm-card-details">
                    <div>
                      <dt>Product ID</dt>
                      <dd>{row.product_code}</dd>
                    </div>
                    <div>
                      <dt>Thickness</dt>
                      <dd>{row.CategoryId?.name || "—"}</dd>
                    </div>
                    <div>
                      <dt>Size</dt>
                      <dd>{sizeNames(row, currentColor?.color_id)}</dd>{" "}
                    </div>
                    <div>
                      <dt>Variant</dt>
                      <dd>{row.VariantId?.name || "—"}</dd>
                    </div>
                    {colorOptions.length > 0 && (
                      <div>
                        <dt>Color</dt>
                        <dd className="sofa-color-cell">
                          {currentColor && (
                            <i
                              className="mm-dot"
                              style={{ background: currentColor.hex_code }}
                            />
                          )}
                          <Dropdown
                            value={String(selectedColorId || "")}
                            onChange={(value) => {
                              setActiveColors((prev) => ({
                                ...prev,
                                [row.id]: Number(value),
                              }));
                              setActiveImages((prev) => ({
                                ...prev,
                                [row.id]: 0,
                              }));
                            }}
                            options={colorOptions.map((c) => ({
                              value: String(c.color_id),
                              label: c.name,
                            }))}
                            ariaLabel={`Select ${row.name} color`}
                          />
                        </dd>
                      </div>
                    )}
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
            );
          })}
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
                <div className="mm-view-media">
                  {!viewUrl ? (
                    <div className="mm-image-placeholder">
                      <span>KRISHNA</span>
                    </div>
                  ) : isVideoUrl(viewUrl) ? (
                    <CardVideo key={viewUrl} src={resolveImg(viewUrl)} />
                  ) : (
                    <img src={resolveImg(viewUrl)} alt={selected.name} />
                  )}
                </div>

                {viewPhotos.length > 1 && (
                  <div className="mm-strip">
                    {viewPhotos.map((url, i) => (
                      <button
                        type="button"
                        key={`${url}-${i}`}
                        aria-label={`Show item ${i + 1}`}
                        className={url === viewUrl ? "on" : ""}
                        onClick={() => setViewIndex(i)}
                      >
                        {isVideoUrl(url) ? (
                          <>
                            <video
                              src={`${resolveImg(url)}#t=0.1`}
                              muted
                              preload="metadata"
                            />
                            <i>▶</i>
                          </>
                        ) : (
                          <img src={resolveImg(url)} alt="" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {viewOptions.length > 0 && (
                  <div className="mm-swatches">
                    {viewOptions.map((c) => (
                      <button
                        type="button"
                        key={c.color_id}
                        className={
                          c.color_id === viewColor?.color_id ? "on" : ""
                        }
                        onClick={() => {
                          setViewColorId(c.color_id);
                          setViewIndex(0);
                        }}
                      >
                        <i style={{ background: c.hex_code }} />
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}

                <div className="mm-v-top">
                  <strong>{money(viewColor?.price ?? selected.price)}</strong>
                  <div className="mm-pill-row">
                    <span
                      className={`mm-pill ${(viewColor?.stock_status ?? selected.stock_status).toLowerCase()}`}
                    >
                      {
                        stockLabel[
                          viewColor?.stock_status ?? selected.stock_status
                        ]
                      }
                    </span>
                    <span
                      className={`mm-pill ${selected.status === "ACTIVE" ? "active" : "inactive"}`}
                    >
                      {selected.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                  </div>
                </div>

                <h3 className="mm-v-title">Details</h3>
                <dl className="mm-v-table">
                  <div>
                    <dt>Product ID</dt>
                    <dd>{selected.product_code}</dd>
                  </div>
                  <div>
                    <dt>Thickness</dt>
                    <dd>{selected.CategoryId?.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>Size</dt>
                    <dd>{sizeNames(selected, viewColor?.color_id)}</dd>
                  </div>
                  <div>
                    <dt>Variant</dt>
                    <dd>{selected.VariantId?.name || "—"}</dd>
                  </div>
                  <div>
                    <dt>Color</dt>
                    <dd>{viewColor?.name ?? "No color"}</dd>
                  </div>
                </dl>

                <h3 className="mm-v-title">Specifications</h3>
                {viewSpecs.length ? (
                  <dl className="mm-v-table">
                    {viewSpecs.map((s, i) => (
                      <div key={i}>
                        <dt>{s.label}</dt>
                        <dd>{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="mm-v-text">No specifications added.</p>
                )}

                <h3 className="mm-v-title">Description</h3>
                <div className="mm-v-box">
                  {selected.meta_description || "—"}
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
                    <span>Thickness</span>
                    <Dropdown
                      value={form.category_name || ""}
                      onChange={(v) => setField("category_name", v)}
                      options={[
                        { value: "", label: "Select Thickness" },
                        ...CATEGORY_OPTIONS.map((c) => ({
                          value: c,
                          label: c,
                        })),
                      ]}
                      ariaLabel="Thickness"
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
                  <div className="mm-field mm-description">
                    <span>Colors</span>
                    <div className="mm-chips">
                      {colors.map((c) => (
                        <label
                          key={c.id}
                          className={`mm-chip ${selectedColorIds.includes(c.id) ? "on" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={selectedColorIds.includes(c.id)}
                            onChange={(e) => {
                              setNoColor(false);
                              toggleColor(c.id, e.target.checked);
                            }}
                          />
                          <i
                            className="mm-dot"
                            style={{ background: c.hex_code }}
                          />
                          {c.name}
                        </label>
                      ))}
                      <button
                        type="button"
                        className={`mm-chip ${noColor ? "on" : ""}`}
                        onClick={() => {
                          setNoColor(true);
                          setSelectedColorIds([]);
                          setColorVariants([]);
                        }}
                      >
                        No color
                      </button>
                    </div>
                    {colorVariants.map((v) => {
                      const info = colors.find((c) => c.id === v.color_id);
                      return (
                        <div className="mm-variant" key={v.color_id}>
                          <div className="mm-variant-head">
                            <i
                              className="mm-dot"
                              style={{ background: info?.hex_code }}
                            />
                            <b>{info?.name}</b>
                            <button
                              type="button"
                              onClick={() => toggleColor(v.color_id, false)}
                            >
                              Remove
                            </button>
                          </div>

                          <div className="mm-variant-row">
                            <label className="mm-field">
                              <span>Price (₹)</span>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                placeholder="₹ 0"
                                value={v.price || ""}
                                onChange={(e) =>
                                  updateColorVariant(v.color_id, {
                                    price: Number(e.target.value),
                                  })
                                }
                              />
                            </label>
                            <div className="mm-field">
                              <span>Stock status</span>
                              <Dropdown
                                value={v.stock_status}
                                options={STOCK_OPTIONS}
                                ariaLabel="Stock status"
                                onChange={(s) =>
                                  updateColorVariant(v.color_id, {
                                    stock_status:
                                      s as MattressPayload["stock_status"],
                                  })
                                }
                              />
                            </div>
                          </div>

                          <div className="mm-field">
                            <span>Size</span>
                            <SizeChips
                              options={sizes}
                              value={v.size_ids}
                              onChange={(ids) =>
                                updateColorVariant(v.color_id, {
                                  size_ids: ids,
                                })
                              }
                            />
                          </div>

                          <div className="mm-field">
                            <span>Images and videos</span>
                            {renderPicker(v.color_id, v.media)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {showDetails && !hasColors && (
                    <div className="mm-field mm-description">
                      <span>Size</span>
                      <SizeChips
                        options={sizes}
                        value={sizeIds}
                        onChange={setSizeIds}
                      />
                    </div>
                  )}
                  {showDetails && !hasColors && (
                    <label className="mm-field">
                      <span>Price</span>
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="₹ 0"
                        value={form.price || ""}
                        onChange={(e) =>
                          setField("price", Number(e.target.value))
                        }
                      />
                    </label>
                  )}
                  {showDetails && !hasColors && (
                    <div className="mm-field">
                      <span>Stock status</span>
                      <Dropdown
                        value={form.stock_status}
                        options={STOCK_OPTIONS}
                        ariaLabel="Stock status"
                        onChange={(v) =>
                          setField(
                            "stock_status",
                            v as MattressPayload["stock_status"],
                          )
                        }
                      />
                    </div>
                  )}
                  {showDetails && (
                    <div className="mm-field">
                      <span>Status</span>
                      <Dropdown
                        value={form.status}
                        ariaLabel="Status"
                        options={[
                          { value: "ACTIVE", label: "Active" },
                          { value: "INACTIVE", label: "Inactive" },
                        ]}
                        onChange={(v) =>
                          setField("status", v as MattressPayload["status"])
                        }
                      />
                    </div>
                  )}
                  {showDetails && !hasColors && (
                    <div className="mm-field mm-description">
                      <span>Product images and videos</span>
                      {renderPicker(null, baseMedia)}
                    </div>
                  )}
                  {showDetails && (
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
                  )}
                  {showDetails && (
                    <SpecFields rows={specs} onChange={setSpecs} />
                  )}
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
