import { useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";

/**
 * Toast notifications.
 *
 * Usage (no provider / no changes to App.tsx needed):
 *   const toast = useToast();
 *   toast.success('Saved.');   // add / update
 *   toast.info('Status updated.');
 *   toast.warning('Deleted.');
 *   toast.error('Something failed.');
 *
 * An optional second argument sets the duration in ms: toast.success('Saved', 2000)
 *
 * Tip: wrap part of a message in **double asterisks** to show it in bold,
 * e.g. toast.success('**Test Red** deleted successfully.')
 */

export type ToastKind = "success" | "info" | "warning" | "error";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

const DEFAULT_DURATION: Record<ToastKind, number> = {
  success: 3500,
  info: 3500,
  warning: 4500,
  error: 6000,
};
const MAX_VISIBLE = 5;
const ICONS: Record<ToastKind, string> = {
  success: "✓",
  info: "i",
  warning: "!",
  error: "✕",
};

// ---- tiny external store ----
let items: ToastItem[] = [];
let nextId = 1;
let hostMounted = false;
const listeners = new Set<() => void>();
const timers = new Map<number, number>();

const emit = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const getSnapshot = () => items;

function dismiss(id: number): void {
  const timer = timers.get(id);
  if (timer !== undefined) window.clearTimeout(timer);
  timers.delete(id);
  items = items.filter((item) => item.id !== id);
  emit();
}

const STYLE_ID = "kf-toast-style";
const CSS = `
.kf-toast-stack{position:fixed;top:16px;right:16px;z-index:10000;display:flex;flex-direction:column;gap:10px;width:min(380px,calc(100vw - 32px));pointer-events:none}
.kf-toast{pointer-events:auto;display:flex;align-items:flex-start;gap:10px;padding:12px 12px 12px 14px;border-radius:10px;background:#fff;color:#1f2937;border:1px solid #e5e7eb;border-left:5px solid var(--kf-toast-accent);box-shadow:0 8px 24px rgba(0,0,0,.16);font:500 14px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;animation:kf-toast-in .18s ease-out}
.kf-toast--success{--kf-toast-accent:#16a34a}
.kf-toast--info{--kf-toast-accent:#2563eb}
.kf-toast--warning{--kf-toast-accent:#d97706}
.kf-toast--error{--kf-toast-accent:#dc2626}
.kf-toast__icon{flex:none;width:20px;height:20px;border-radius:50%;background:var(--kf-toast-accent);color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:1px}
.kf-toast__msg{flex:1;min-width:0;overflow-wrap:anywhere}
.kf-toast__msg strong{color:#111827;font-weight:700}
.kf-toast__rest{color:#6b7280;font-weight:400}
.kf-toast__close{flex:none;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;margin:-3px -3px -3px 0;padding:0;border:0;border-radius:50%;background:transparent;color:#9ca3af;cursor:pointer;transition:background .15s,color .15s}
.kf-toast__close:hover{background:#f3f4f6;color:#111827}
.kf-toast__close:active{background:#e5e7eb}
.kf-toast__close:focus-visible{outline:2px solid var(--kf-toast-accent);outline-offset:1px}
@keyframes kf-toast-in{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.kf-toast{animation:none}}
@media (max-width:560px){
.kf-toast-stack{top:10px;right:10px;left:auto;width:auto;max-width:min(300px,calc(100vw - 20px));align-items:flex-end;gap:8px}
.kf-toast{min-width:200px;max-width:100%;gap:8px;padding:8px 8px 8px 10px;border-radius:8px;border-left-width:4px;font-size:12px;line-height:1.35;box-shadow:0 6px 18px rgba(0,0,0,.14)}
.kf-toast__icon{width:16px;height:16px;font-size:10px;margin-top:0}
.kf-toast__close{margin:0}
}
`;

// **text** renders bold; the remaining words render in a lighter color.
// Messages without ** are unchanged. No HTML is injected.
const renderMessage = (message: string) => {
  if (!message.includes("**")) return message;
  return message.split(/\*\*(.+?)\*\*/g).map((part, index) => {
    if (index % 2 === 1) return <strong key={index}>{part}</strong>;
    return part ? (
      <span key={index} className="kf-toast__rest">
        {part}
      </span>
    ) : null;
  });
};

function ToastHost() {
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return (
    <div className="kf-toast-stack" aria-live="polite">
      {list.map((item) => (
        <div
          key={item.id}
          className={`kf-toast kf-toast--${item.kind}`}
          role={item.kind === "error" ? "alert" : "status"}
        >
          <span className="kf-toast__icon" aria-hidden="true">
            {ICONS[item.kind]}
          </span>
          <span className="kf-toast__msg">{renderMessage(item.message)}</span>
          <button
            type="button"
            className="kf-toast__close"
            aria-label="Dismiss notification"
            onClick={() => dismiss(item.id)}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}

function mountHost(): void {
  if (hostMounted || typeof document === "undefined") return;
  hostMounted = true;
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  style.textContent = CSS;
  const container = document.createElement("div");
  container.id = "kf-toast-root";
  document.body.appendChild(container);
  createRoot(container).render(<ToastHost />);
}

function show(
  kind: ToastKind,
  message: unknown,
  durationMs: number = DEFAULT_DURATION[kind],
): number {
  const text =
    typeof message === "string" ? message.trim() : String(message ?? "").trim();
  if (!text) return -1;
  mountHost();
  const id = nextId++;
  const next = [...items, { id, kind, message: text }];
  items = next.slice(-MAX_VISIBLE);
  emit();
  timers.set(
    id,
    window.setTimeout(() => dismiss(id), durationMs),
  );
  return id;
}

export const toast = {
  success: (message: string, durationMs?: number) =>
    show("success", message, durationMs),
  info: (message: string, durationMs?: number) =>
    show("info", message, durationMs),
  warning: (message: string, durationMs?: number) =>
    show("warning", message, durationMs),
  error: (message: string, durationMs?: number) =>
    show("error", message, durationMs),
  dismiss,
};

export function useToast() {
  return toast;
}
