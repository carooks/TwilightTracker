import { Toast } from '../hooks/useToast';

interface ToastContainerProps {
  toasts: Toast[];
  onRemove: (id: string) => void;
}

const TOAST_COLORS = {
  success: { bg: '#10b981', border: '#059669', icon: '✓' },
  error: { bg: '#dc2626', border: '#b91c1c', icon: '✕' },
  warning: { bg: '#fbbf24', border: '#f59e0b', icon: '⚠' },
  info: { bg: '#2563eb', border: '#1d4ed8', icon: 'ℹ' },
};

export function ToastContainer({ toasts, onRemove }: ToastContainerProps) {
  if (toasts.length === 0) return null;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.slice(-4).map((toast) => (
        <div key={toast.id} className={`toast toast--${toast.type}`} onClick={() => onRemove(toast.id)}>
          <span className="toast__icon" aria-hidden="true">
            {TOAST_COLORS[toast.type].icon}
          </span>
          <span className="toast__msg">{toast.message}</span>
          <button
            className="toast__close"
            aria-label="Dismiss"
            data-sfx="none"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(toast.id);
            }}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
