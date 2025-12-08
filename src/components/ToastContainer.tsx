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
    <div
      style={{
        position: 'fixed',
        top: '20px',
        right: '20px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        maxWidth: '400px',
      }}
    >
      {toasts.map((toast) => {
        const colors = TOAST_COLORS[toast.type];
        return (
          <div
            key={toast.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              padding: '12px 16px',
              backgroundColor: colors.bg,
              border: `2px solid ${colors.border}`,
              borderRadius: '8px',
              color: 'white',
              boxShadow: `0 4px 12px rgba(0, 0, 0, 0.4), 0 0 20px ${colors.bg}60`,
              animation: 'slideInRight 0.3s ease-out',
              cursor: 'pointer',
            }}
            onClick={() => onRemove(toast.id)}
          >
            <span style={{ fontSize: '20px', fontWeight: 'bold' }}>
              {colors.icon}
            </span>
            <span style={{ flex: 1, fontSize: '14px', fontWeight: '500' }}>
              {toast.message}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(toast.id);
              }}
              style={{
                background: 'none',
                border: 'none',
                color: 'white',
                fontSize: '18px',
                cursor: 'pointer',
                padding: '0 4px',
                opacity: 0.7,
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.opacity = '1';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.opacity = '0.7';
              }}
            >
              ×
            </button>
          </div>
        );
      })}
      <style>{`
        @keyframes slideInRight {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}
