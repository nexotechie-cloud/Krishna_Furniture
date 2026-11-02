import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { AxiosError } from "axios";
import {
  addEnquiryMessage,
  getEnquiries,
  getEnquiry,
  sendEnquiryQuotation,
  updateEnquiryStatus,
  retryQuotationWhatsApp,
  resolveEnquiryImageUrl,
} from "../../../api/enquiryApi";
import "./Enquiries.css";

type Enquiry = {
  id: number;
  enquiry_no: string;
  requirement: string;
  product_type: string;
  material?: string;
  color?: string;
  width_in?: string | number;
  depth_in?: string | number;
  height_in?: string | number;
  quantity: number;
  city?: string;
  status: string;
  quotation_amount?: string | number;
  created_at: string;
  CustomerId?: { full_name: string; email: string; phone?: string };
  Attachments?: Array<{ id: number; FileId?: { original_name: string; storage_path: string; mime_type: string } }>;
  Quotations?: Array<{
    id: number;
    amount: string;
    message?: string;
    version_no: number;
    sent_at: string;
    Attachments?: Array<{ id: number; FileId?: { original_name: string; storage_path: string } }>;
    WhatsAppNotification?: { id: number; status: string; error_message?: string | null } | null;
  }>;
  Messages?: Array<{
    id: number;
    sender_type: string;
    message: string;
    created_at: string;
  }>;
};

const statusLabels: Record<string, string> = {
  NEW: "New",
  IN_DISCUSSION: "In discussion",
  QUOTED: "Quoted",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  CLOSED: "Closed",
};
const formatMoney = (amount?: string | number) =>
  amount == null ? "" : `₹ ${Number(amount).toLocaleString("en-IN")}`;
const dimension = (enquiry: Enquiry) =>
  [
    enquiry.width_in && `${enquiry.width_in}" W`,
    enquiry.depth_in && `${enquiry.depth_in}" D`,
    enquiry.height_in && `${enquiry.height_in}" H`,
  ]
    .filter(Boolean)
    .join(" × ") || "Not specified";

const Enquiries = () => {
  const [items, setItems] = useState<Enquiry[]>([]);
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [amount, setAmount] = useState("");
  const [message, setMessage] = useState("");
  const [reply, setReply] = useState("");
  const [quoteImages, setQuoteImages] = useState<File[]>([]);
  const [quoteImagePreviews, setQuoteImagePreviews] = useState<string[]>([]);
  const [quoteDropActive, setQuoteDropActive] = useState(false);
  const [whatsappIssue, setWhatsappIssue] = useState<{ quotationId: number; message: string } | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const urls = quoteImages.map((image) => URL.createObjectURL(image));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep previews in sync with object URLs.
    setQuoteImagePreviews(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [quoteImages]);

  const addQuoteImages = (incoming: File[]) => {
    if (!incoming.length) return;
    if (incoming.some((image) => !["image/jpeg", "image/png"].includes(image.type))) { setError("WhatsApp quotation images must be JPEG or PNG."); return; }
    if (incoming.some((image) => image.size > 5 * 1024 * 1024)) { setError("Each quotation image must be 5 MB or smaller."); return; }
    const newImages = incoming.filter((image) => !quoteImages.some((existing) => existing.name === image.name && existing.size === image.size && existing.lastModified === image.lastModified));
    if (quoteImages.length + newImages.length > 10) { setError("You can attach up to 10 images to a quotation."); return; }
    setError("");
    setQuoteImages((current) => [...current, ...newImages]);
  };

  const loadItems = useCallback(
    async (selectId?: number) => {
      try {
        const result = await getEnquiries();
        const rows: Enquiry[] = result.data.data || [];
        setItems(rows);
        const next =
          rows.find((item) => item.id === (selectId ?? selected?.id)) ||
          rows[0] ||
          null;
        if (next) {
          const detail = await getEnquiry(next.id);
          setSelected(detail.data.data);
          const latestQuote = detail.data.data.Quotations?.[0];
          if (latestQuote?.WhatsAppNotification?.status === "FAILED") {
            setWhatsappIssue({ quotationId: latestQuote.id, message: latestQuote.WhatsAppNotification.error_message || "WhatsApp delivery failed." });
          } else setWhatsappIssue(null);
          setAmount(
            detail.data.data.quotation_amount
              ? String(detail.data.data.quotation_amount)
              : "",
          );
        } else setSelected(null);
      } catch (err) {
        const e = err as AxiosError<{ message?: string }>;
        setError(
          e.response?.data?.message ||
            "Unable to load enquiries. Check the server connection.",
        );
      } finally {
        setLoading(false);
      }
    },
    [selected?.id],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch the initial enquiry list.
    loadItems();
  }, [loadItems]);

  const visibleItems = useMemo(
    () =>
      items.filter((item) => {
        const matchStatus = filter === "ALL" || item.status === filter;
        const text =
          `${item.enquiry_no} ${item.CustomerId?.full_name || ""} ${item.requirement}`.toLowerCase();
        return matchStatus && text.includes(search.toLowerCase());
      }),
    [items, filter, search],
  );

  const selectItem = async (item: Enquiry) => {
    setSelected(item);
    setError("");
    setNotice("");
    setWhatsappIssue(null);
    setQuoteImages([]);
    try {
      const result = await getEnquiry(item.id);
      setSelected(result.data.data);
      const latestQuote = result.data.data.Quotations?.[0];
      if (latestQuote?.WhatsAppNotification?.status === "FAILED") {
        setWhatsappIssue({ quotationId: latestQuote.id, message: latestQuote.WhatsAppNotification.error_message || "WhatsApp delivery failed." });
      } else setWhatsappIssue(null);
      setAmount(
        result.data.data.quotation_amount
          ? String(result.data.data.quotation_amount)
          : "",
      );
    } catch {
      setError("Unable to load enquiry details.");
    }
  };

  const handleQuote = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await sendEnquiryQuotation(selected.id, {
        amount: Number(amount),
        message,
      }, quoteImages);
      const response = result.data;
      if (response.whatsapp?.sent) {
        setNotice("Quotation saved and sent to the customer on WhatsApp.");
        setWhatsappIssue(null);
      } else {
        setError(`Quotation saved, but WhatsApp was not sent: ${response.whatsapp?.message || "Delivery failed."}`);
        setWhatsappIssue({ quotationId: response.data.id, message: response.whatsapp?.message || "Delivery failed." });
      }
      setMessage("");
      setQuoteImages([]);
      await loadItems(selected.id);
    } catch (err) {
      const e = err as AxiosError<{ message?: string }>;
      setError(e.response?.data?.message || "Unable to send quotation.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (status: string) => {
    if (!selected) return;
    setSaving(true);
    setError("");
    try {
      await updateEnquiryStatus(selected.id, status);
      await loadItems(selected.id);
    } catch {
      setError("Unable to update enquiry status.");
    } finally {
      setSaving(false);
    }
  };

  const handleReply = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !reply.trim()) return;
    setSaving(true);
    setError("");
    try {
      await addEnquiryMessage(selected.id, reply);
      setReply("");
      await loadItems(selected.id);
      setNotice("Message added.");
    } catch {
      setError("Unable to add message.");
    } finally {
      setSaving(false);
    }
  };

  const handleRetryWhatsApp = async () => {
    if (!selected || !whatsappIssue) return;
    setSaving(true);
    setError("");
    try {
      const result = await retryQuotationWhatsApp(selected.id, whatsappIssue.quotationId);
      if (!result.data.success) throw new Error(result.data.whatsapp?.message || result.data.message || "WhatsApp delivery failed.");
      setWhatsappIssue(null);
      setNotice("Quotation sent to the customer on WhatsApp.");
    } catch (err) {
      const e = err as AxiosError<{ message?: string; whatsapp?: { message?: string } }>;
      const reason = e.response?.data?.whatsapp?.message || e.response?.data?.message || (err instanceof Error ? err.message : "WhatsApp delivery failed.");
      setWhatsappIssue((current) => current ? { ...current, message: reason } : current);
      setError(`WhatsApp delivery failed: ${reason}`);
    } finally {
      setSaving(false);
    }
  };

  const newCount = items.filter((item) => item.status === "NEW").length;
  return (
    <main className="enquiries">
      <header className="enquiries-heading">
        <div>
          <h1>Custom enquiries</h1>
          <p>Review bespoke requests and share quotations.</p>
        </div>
        <div className="enquiries-toolbar">
          <input
            aria-label="Search enquiries"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search enquiries..."
          />
          <select
            aria-label="Filter by status"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="ALL">All enquiries</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </header>
      {(error || notice) && (
        <div
          className={`enquiries-alert ${error ? "is-error" : ""}`}
          role="status"
        >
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
      {whatsappIssue && <div className="enquiry-whatsapp-retry" role="status">
        <span>Quotation saved · WhatsApp delivery pending: {whatsappIssue.message}</span>
        <button type="button" onClick={handleRetryWhatsApp} disabled={saving}>{saving ? "Retrying…" : "Retry WhatsApp"}</button>
      </div>}
      <div className="enquiries-workspace">
        <section className="enquiries-list-panel" aria-label="Enquiry list">
          <div className="enquiries-list-heading">
            <h2>New enquiries</h2>
            <span>{newCount} awaiting review</span>
          </div>
          <div className="enquiries-list-scroll">
            {loading ? (
              <p className="enquiries-empty">Loading enquiries…</p>
            ) : visibleItems.length ? (
              visibleItems.map((item) => (
                <button
                  key={item.id}
                  className={`enquiry-row ${selected?.id === item.id ? "is-selected" : ""}`}
                  onClick={() => selectItem(item)}
                >
                  <span>
                    <strong>
                      {item.enquiry_no} ·{" "}
                      {item.CustomerId?.full_name || "Customer"}
                    </strong>
                    <small>{item.requirement}</small>
                  </span>
                  <span className="enquiry-row-meta">
                    <small>
                      {item.city || statusLabels[item.status] || item.status}
                    </small>
                    <b aria-hidden="true">›</b>
                  </span>
                </button>
              ))
            ) : (
              <p className="enquiries-empty">
                {items.length
                  ? "No enquiries match your search."
                  : "No enquiries yet."}
              </p>
            )}
          </div>
        </section>
        <section className="enquiry-detail-panel" aria-label="Enquiry details">
          {!selected ? (
            <div className="enquiries-empty">
              Select an enquiry to review its details.
            </div>
          ) : (
            <>
              <div className="enquiry-detail-top">
                <span className="enquiry-eyebrow">
                  ENQUIRY {selected.enquiry_no}
                </span>
                <select
                  aria-label="Enquiry status"
                  value={selected.status}
                  disabled={saving}
                  onChange={(e) => handleStatus(e.target.value)}
                >
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <h2>{selected.CustomerId?.full_name || "Customer"}</h2>
              <p className="enquiry-requirement">{selected.requirement}</p>
              <div className="enquiry-specs">
                <div>
                  <span>Material</span>
                  <strong>{selected.material || "Not specified"}</strong>
                </div>
                <div>
                  <span>Color</span>
                  <strong>{selected.color || "Not specified"}</strong>
                </div>
                <div>
                  <span>Dimensions</span>
                  <strong>{dimension(selected)}</strong>
                </div>
                <div>
                  <span>City</span>
                  <strong>{selected.city || "Not specified"}</strong>
                </div>
                <div>
                  <span>Quantity</span>
                  <strong>{selected.quantity || 1}</strong>
                </div>
                <div>
                  <span>Contact</span>
                  <strong>
                    {selected.CustomerId?.phone ||
                      selected.CustomerId?.email ||
                      "—"}
                  </strong>
                </div>
              </div>
              <section className="enquiry-attachments" aria-label="Customer enquiry images">
                <h3>Customer enquiry images</h3>
                {selected.Attachments?.length ? (
                  <div className="enquiry-image-grid">
                    {selected.Attachments.map((attachment) => attachment.FileId ? (
                      <a key={attachment.id} href={resolveEnquiryImageUrl(attachment.FileId.storage_path)} target="_blank" rel="noreferrer" title={attachment.FileId.original_name}>
                        <img src={resolveEnquiryImageUrl(attachment.FileId.storage_path)} alt={attachment.FileId.original_name} />
                        <span>{attachment.FileId.original_name}</span>
                      </a>
                    ) : null)}
                  </div>
                ) : <p className="enquiry-no-images">No customer images were attached to this enquiry.</p>}
              </section>
              {selected.Quotations?.length ? (
                <div className="enquiry-quote-history">
                  <h3>Quotation history</h3>
                  {selected.Quotations.map((quote) => (
                    <div className="enquiry-quote-entry" key={quote.id}>
                      <p><strong>v{quote.version_no} · {formatMoney(quote.amount)}</strong><span>{quote.message || "Quotation sent"}</span></p>
                      {quote.Attachments?.map((attachment) => attachment.FileId && <a key={attachment.id} href={resolveEnquiryImageUrl(attachment.FileId.storage_path)} target="_blank" rel="noreferrer" className="enquiry-quote-image-link">View quotation image · {attachment.FileId.original_name}</a>)}
                      {quote.WhatsAppNotification && <small className={`enquiry-wa-status ${quote.WhatsAppNotification.status === "SENT" ? "is-sent" : quote.WhatsAppNotification.status === "FAILED" ? "is-failed" : ""}`}>WhatsApp: {quote.WhatsAppNotification.status.toLowerCase()}</small>}
                    </div>
                  ))}
                </div>
              ) : null}
              {selected.Messages?.length ? (
                <div className="enquiry-messages">
                  <h3>Conversation</h3>
                  {selected.Messages.map((item) => (
                    <p key={item.id}>
                      <strong>
                        {item.sender_type === "STAFF" ? "Team" : "Customer"}
                      </strong>
                      <span>{item.message}</span>
                    </p>
                  ))}
                </div>
              ) : null}
              <form className="enquiry-quote-form" onSubmit={handleQuote}>
                <label htmlFor="quote-amount">Quotation amount</label>
                <input
                  id="quote-amount"
                  required
                  type="number"
                  min="1"
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="₹ Enter amount"
                />
                <label htmlFor="quote-message">Message</label>
                <textarea
                  id="quote-message"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Add a note for the customer..."
                />
                <label htmlFor="quote-images">Quotation images <span className="enquiry-optional-label">(optional · up to 10)</span></label>
                <div className="enquiry-quote-image-picker">
                  <label className={`enquiry-quote-image-drop ${quoteDropActive ? "is-dragging" : ""}`} htmlFor="quote-images" onDragOver={(event) => { event.preventDefault(); setQuoteDropActive(true); }} onDragLeave={() => setQuoteDropActive(false)} onDrop={(event) => { event.preventDefault(); setQuoteDropActive(false); addQuoteImages(Array.from(event.dataTransfer.files)); }}><span aria-hidden="true">＋</span><strong>Drop images here or browse files</strong><small>Select multiple JPEG or PNG images · 5 MB max each · up to 10</small></label>
                  <input id="quote-images" className="enquiry-quote-image-input" type="file" accept="image/jpeg,image/png" multiple disabled={saving} onChange={(event) => { addQuoteImages(Array.from(event.target.files || [])); event.target.value = ""; }} />
                  {quoteImages.length > 0 && <div className="enquiry-quote-image-previews">{quoteImages.map((image, index) => <div className="enquiry-quote-image-preview" key={`${image.name}-${image.lastModified}-${index}`}><img src={quoteImagePreviews[index]} alt={`Quotation attachment ${index + 1}: ${image.name}`} /><span title={image.name}>{image.name} · {(image.size / (1024 * 1024)).toFixed(2)} MB</span><button type="button" onClick={() => setQuoteImages((current) => current.filter((_, imageIndex) => imageIndex !== index))} disabled={saving}>Remove</button></div>)}</div>}
                </div>
                <button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Send quotation"}
                </button>
              </form>
              <form className="enquiry-reply-form" onSubmit={handleReply}>
                <label htmlFor="enquiry-reply">Add a message</label>
                <div>
                  <input
                    id="enquiry-reply"
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Write a follow-up..."
                  />
                  <button disabled={saving || !reply.trim()}>Send</button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
};

export default Enquiries;
