import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';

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
 */

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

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
const ICONS: Record<ToastKind, string> = { success: '✓', info: 'i', warning: '!', error: '✕' };

// ---- tiny external store ----
let items: ToastItem[] = [];
let nextId = 1;
let hostMounted = false;
const listeners = new Set<() => void>();
const timers = new Map<number, number>();

const emit = () => listeners.forEach(listener => listener());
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
  items = items.filter(item => item.id !== id);
  emit();
}

const STYLE_ID = 'kf-toast-style';
const CSS = `
.kf-toast-stack{position:fixed;top:16px;right:16px;z-index:10000;display:flex;flex-direction:column;gap:10px;width:min(380px,calc(100vw - 32px));pointer-events:none}
.kf-toast{pointer-events:auto;display:flex;align-items:flex-start;gap:10px;padding:12px 12px 12px 14px;border-radius:10px;background:#fff;color:#1f2937;border:1px solid #e5e7eb;border-left:5px solid var(--kf-toast-accent);box-shadow:0 8px 24px rgba(0,0,0,.16);font:500 14px/1.4 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;animation:kf-toast-in .18s ease-out}
.kf-toast--success{--kf-toast-accent:#16a34a}
.kf-toast--info{--kf-toast-accent:#2563eb}
.kf-toast--warning{--kf-toast-accent:#d97706}
.kf-toast--error{--kf-toast-accent:#dc2626}
.kf-toast__icon{flex:none;width:20px;height:20px;border-radius:50%;background:var(--kf-toast-accent);color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:1px}
.kf-toast__msg{flex:1;word-break:break-word}
.kf-toast__close{flex:none;border:0;background:transparent;color:#6b7280;font-size:18px;line-height:1;cursor:pointer;padding:0 2px}
.kf-toast__close:hover{color:#111827}
@keyframes kf-toast-in{from{opacity:0;transform:translateX(16px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.kf-toast{animation:none}}
`;

function ToastHost() {
  const list = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return (
    <div className="kf-toast-stack" aria-live="polite">
      {list.map(item => (
        <div
          key={item.id}
          className={`kf-toast kf-toast--${item.kind}`}
          role={item.kind === 'error' ? 'alert' : 'status'}
        >
          <span className="kf-toast__icon" aria-hidden="true">{ICONS[item.kind]}</span>
          <span className="kf-toast__msg">{item.message}</span>
          <button
            type="button"
            className="kf-toast__close"
            aria-label="Dismiss notification"
            onClick={() => dismiss(item.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}

function mountHost(): void {
  if (hostMounted || typeof document === 'undefined') return;
  hostMounted = true;
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const container = document.createElement('div');
  container.id = 'kf-toast-root';
  document.body.appendChild(container);
  createRoot(container).render(<ToastHost />);
}

function show(kind: ToastKind, message: unknown, durationMs: number = DEFAULT_DURATION[kind]): number {
  const text = typeof message === 'string' ? message.trim() : String(message ?? '').trim();
  if (!text) return -1;
  mountHost();
  const id = nextId++;
  const next = [...items, { id, kind, message: text }];
  items = next.slice(-MAX_VISIBLE);
  emit();
  timers.set(id, window.setTimeout(() => dismiss(id), durationMs));
  return id;
}

export const toast = {
  success: (message: string, durationMs?: number) => show('success', message, durationMs),
  info: (message: string, durationMs?: number) => show('info', message, durationMs),
  warning: (message: string, durationMs?: number) => show('warning', message, durationMs),
  error: (message: string, durationMs?: number) => show('error', message, durationMs),
  dismiss,
};

export function useToast() {
  return toast;
}
