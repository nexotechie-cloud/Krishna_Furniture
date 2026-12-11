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
  CustomerId?: { full_name: string; email: string; phone?: string; profile_image_url?: string | null };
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
const formatDateTime = (value?: string) => value
  ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "";
const dimension = (enquiry: Enquiry) =>
  [
    enquiry.width_in && `${enquiry.width_in}" W`,
    enquiry.depth_in && `${enquiry.depth_in}" D`,
    enquiry.height_in && `${enquiry.height_in}" H`,
  ]
    .filter(Boolean)
    .join(" × ") || "Not specified";
const initials = (name?: string) =>
  (name || "Customer").trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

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
      setNotice("Reply added to the enquiry conversation.");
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
  const quotedCount = items.filter((item) => item.status === "QUOTED").length;
  const activeCount = items.filter((item) => item.status === "IN_DISCUSSION").length;
  const chatEntries = selected
    ? [
        ...(selected.Messages || []).map((item) => ({
          kind: "message" as const,
          id: `message-${item.id}`,
          sender_type: item.sender_type,
          message: item.message,
          created_at: item.created_at,
        })),
        ...(selected.Quotations || []).map((quote) => ({
          kind: "quotation" as const,
          id: `quotation-${quote.id}`,
          sender_type: "STAFF",
          message: quote.message || "",
          created_at: quote.sent_at,
          amount: quote.amount,
          version_no: quote.version_no,
        })),
      ].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    : [];
  return (
    <main className="enquiries">
      <header className="enquiries-heading">
        <div>
          <h1>Custom enquiries</h1>
          <p>Manage customer requests, keep conversations clear, and send quotations.</p>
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
      <section className="enquiries-overview" aria-label="Enquiry overview">
        <article><span className="enquiry-overview-icon">✉</span><div><small>Total enquiries</small><strong>{items.length}</strong></div></article>
        <article className="is-new"><span className="enquiry-overview-icon">◷</span><div><small>Awaiting review</small><strong>{newCount}</strong></div></article>
        <article><span className="enquiry-overview-icon">↔</span><div><small>In discussion</small><strong>{activeCount}</strong></div></article>
        <article><span className="enquiry-overview-icon">₹</span><div><small>Quoted</small><strong>{quotedCount}</strong></div></article>
      </section>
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
            <h2>Customer enquiries</h2>
            <span>{visibleItems.length} shown</span>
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
                    <small className="enquiry-row-date">{formatDateTime(item.created_at)}</small>
                  </span>
                  <span className="enquiry-row-meta">
                    <small className={`enquiry-status-pill status-${item.status.toLowerCase()}`}>{statusLabels[item.status] || item.status}</small>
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
                <div className="enquiry-status-control">
                  <div className="enquiry-current-status">
                    <span>Current status</span>
                    <strong className={`enquiry-current-status-badge status-${selected.status.toLowerCase()}`}>{statusLabels[selected.status] || selected.status}</strong>
                  </div>
                  <label className="enquiry-status-change">
                    <span>Change status</span>
                    <select aria-label="Change enquiry status" value={selected.status} disabled={saving} onChange={(event) => void handleStatus(event.target.value)}>
                      {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                    <small>Status updates after you choose a new stage.</small>
                  </label>
                </div>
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
              <section className="enquiry-conversation" aria-label="Enquiry question history">
                <header className="enquiry-chat-header">
                  <span className="enquiry-chat-avatar">
                    {initials(selected.CustomerId?.full_name)}
                    {selected.CustomerId?.profile_image_url && <img src={selected.CustomerId.profile_image_url} alt="" onError={(event) => event.currentTarget.remove()} />}
                  </span>
                  <div className="enquiry-chat-contact"><h3>{selected.CustomerId?.full_name || "Customer"}</h3><p>Customer enquiry</p></div>
                  <span className="enquiry-chat-count">{chatEntries.length} updates</span>
                </header>
                {chatEntries.length ? <div className="enquiry-message-list">{chatEntries.map((item) => {
                  const fromCustomer = item.sender_type !== "STAFF";
                  return <article className={`enquiry-message ${fromCustomer ? "from-customer" : "from-team"}`} key={item.id}>
                    {fromCustomer && <span className="enquiry-message-avatar">{initials(selected.CustomerId?.full_name)}{selected.CustomerId?.profile_image_url && <img src={selected.CustomerId.profile_image_url} alt="" onError={(event) => event.currentTarget.remove()} />}</span>}
                    <div className="enquiry-message-bubble">
                      <div className="enquiry-message-meta"><strong>{item.kind === "quotation" ? `Quotation · v${item.version_no}` : fromCustomer ? (selected.CustomerId?.full_name || "Customer") : "Your team"}</strong><time>{formatDateTime(item.created_at)}</time></div>
                      {item.kind === "quotation" && <div className="enquiry-chat-quote"><span>Quotation amount</span><strong>{formatMoney(item.amount)}</strong></div>}
                      {item.message && <p>{item.message}</p>}
                    </div>
                  </article>;
                })}</div> : <div className="enquiry-conversation-empty"><span aria-hidden="true">◌</span><strong>No messages yet</strong><p>Use the reply box below to start the conversation with this customer.</p></div>}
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
              <form className="enquiry-quote-form" onSubmit={handleQuote}>
                <h3>Prepare quotation</h3>
                <label htmlFor="quote-amount">Quotation amount</label>
                <input id="quote-amount" required type="number" min="1" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹ Enter amount" />
                <label htmlFor="quote-message">Message</label>
                <textarea id="quote-message" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Add a note for the customer..." />
                <label htmlFor="quote-images">Quotation images <span className="enquiry-optional-label">(optional · up to 10)</span></label>
                <div className="enquiry-quote-image-picker">
                  <label className={`enquiry-quote-image-drop ${quoteDropActive ? "is-dragging" : ""}`} htmlFor="quote-images" onDragOver={(event) => { event.preventDefault(); setQuoteDropActive(true); }} onDragLeave={() => setQuoteDropActive(false)} onDrop={(event) => { event.preventDefault(); setQuoteDropActive(false); addQuoteImages(Array.from(event.dataTransfer.files)); }}><span aria-hidden="true">＋</span><strong>Drop images here or browse files</strong><small>Select multiple JPEG or PNG images · 5 MB max each · up to 10</small></label>
                  <input id="quote-images" className="enquiry-quote-image-input" type="file" accept="image/jpeg,image/png" multiple disabled={saving} onChange={(event) => { addQuoteImages(Array.from(event.target.files || [])); event.target.value = ""; }} />
                  {quoteImages.length > 0 && <div className="enquiry-quote-image-previews">{quoteImages.map((image, index) => <div className="enquiry-quote-image-preview" key={`${image.name}-${image.lastModified}-${index}`}><img src={quoteImagePreviews[index]} alt={`Quotation attachment ${index + 1}: ${image.name}`} /><span title={image.name}>{image.name} · {(image.size / (1024 * 1024)).toFixed(2)} MB</span><button type="button" onClick={() => setQuoteImages((current) => current.filter((_, imageIndex) => imageIndex !== index))} disabled={saving}>Remove</button></div>)}</div>}
                </div>
                <button type="submit" disabled={saving}>{saving ? "Saving…" : "Send quotation"}</button>
              </form>
              <form className="enquiry-reply-form" onSubmit={handleReply}>
                <div className="enquiry-reply-heading"><div><label htmlFor="enquiry-reply">Reply to customer</label><p>Your reply will appear in the conversation as a team message.</p></div></div>
                <textarea id="enquiry-reply" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a clear reply or ask a follow-up question…" rows={3} />
                <div className="enquiry-reply-actions"><small>{reply.trim().length} characters</small><button disabled={saving || !reply.trim()}>{saving ? "Sending…" : "Send reply"}</button></div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
};

export default Enquiries;
