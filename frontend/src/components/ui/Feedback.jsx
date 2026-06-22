import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';

/**
 * Feedback layer for the whole app.
 *
 * Replaces the browser's native alert()/confirm() with on-brand,
 * animated, non-blocking UI:
 *   const toast = useToast();      toast.success('Saved!')
 *   const confirm = useConfirm();  if (await confirm({ title, message })) { ... }
 */

const ToastContext = createContext(null);
const ConfirmContext = createContext(null);

export const useToast = () => useContext(ToastContext);
export const useConfirm = () => useContext(ConfirmContext);

const TOAST_STYLES = {
  success: { Icon: CheckCircle2, ring: 'ring-emerald-100', icon: 'text-emerald-500', bar: 'bg-emerald-500' },
  error: { Icon: XCircle, ring: 'ring-rose-100', icon: 'text-rose-500', bar: 'bg-rose-500' },
  info: { Icon: Info, ring: 'ring-brand-100', icon: 'text-brand-600', bar: 'bg-brand-500' },
  warning: { Icon: AlertTriangle, ring: 'ring-amber-100', icon: 'text-amber-500', bar: 'bg-amber-500' },
};

function Toast({ toast, onClose }) {
  const style = TOAST_STYLES[toast.type] || TOAST_STYLES.info;
  const { Icon } = style;
  return (
    <div
      role="status"
      className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl bg-white px-4 py-3 shadow-card ring-1 ${style.ring} animate-toast-in`}
    >
      <span className={`absolute left-0 top-0 h-full w-1 ${style.bar}`} />
      <Icon size={20} className={`mt-0.5 flex-shrink-0 ${style.icon}`} />
      <div className="min-w-0 flex-1">
        {toast.title && <p className="text-sm font-bold text-slate-800">{toast.title}</p>}
        <p className="whitespace-pre-line text-sm text-slate-600">{toast.message}</p>
      </div>
      <button
        onClick={onClose}
        className="-mr-1 flex-shrink-0 rounded-full p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  );
}

function ConfirmDialog({ data, onResolve }) {
  if (!data) return null;
  const tone = data.tone === 'danger' ? 'danger' : 'brand';
  const Icon = tone === 'danger' ? AlertTriangle : Info;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm animate-fade-in" onClick={() => onResolve(false)} />
      <div className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl animate-scale-in">
        <div
          className={`mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl ${
            tone === 'danger' ? 'bg-rose-50 text-rose-500' : 'bg-brand-50 text-brand-600'
          }`}
        >
          <Icon size={28} />
        </div>
        <h3 className="text-center text-lg font-bold text-slate-800">{data.title || 'Are you sure?'}</h3>
        {data.message && (
          <p className="mt-2 whitespace-pre-line text-center text-sm text-slate-500">{data.message}</p>
        )}
        <div className="mt-6 flex gap-3">
          <button
            onClick={() => onResolve(false)}
            className="flex-1 rounded-2xl bg-slate-100 py-3 text-sm font-bold text-slate-700 transition-all hover:bg-slate-200 active:scale-95"
          >
            {data.cancelText || 'Cancel'}
          </button>
          <button
            onClick={() => onResolve(true)}
            className={`flex-1 rounded-2xl py-3 text-sm font-bold text-white shadow-lg transition-all active:scale-95 ${
              tone === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-200'
                : 'bg-brand-600 hover:bg-brand-700 shadow-brand-200'
            }`}
          >
            {data.confirmText || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [confirmState, setConfirmState] = useState(null);
  const resolverRef = useRef(null);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (type, message, options = {}) => {
      const id = ++idRef.current;
      const toast = { id, type, message, title: options.title };
      setToasts((prev) => [...prev, toast]);
      const duration = options.duration ?? (type === 'error' ? 5000 : 3200);
      setTimeout(() => dismiss(id), duration);
      return id;
    },
    [dismiss]
  );

  const toast = useMemo(
    () => ({
      success: (msg, opts) => push('success', msg, opts),
      error: (msg, opts) => push('error', msg, opts),
      info: (msg, opts) => push('info', msg, opts),
      warning: (msg, opts) => push('warning', msg, opts),
      show: (msg, opts) => push(opts?.type || 'info', msg, opts),
    }),
    [push]
  );

  const confirm = useCallback((options) => {
    setConfirmState(options || {});
    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const handleResolve = useCallback((result) => {
    setConfirmState(null);
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      <ConfirmContext.Provider value={confirm}>
        {children}

        {/* Toast stack — top-center, above everything */}
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[110] flex flex-col items-center gap-2 px-4 pt-3 safe-area-top">
          <div className="flex w-full max-w-sm flex-col gap-2">
            {toasts.map((t) => (
              <Toast key={t.id} toast={t} onClose={() => dismiss(t.id)} />
            ))}
          </div>
        </div>

        <ConfirmDialog data={confirmState} onResolve={handleResolve} />
      </ConfirmContext.Provider>
    </ToastContext.Provider>
  );
}
