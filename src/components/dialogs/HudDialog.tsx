import type { ReactNode } from 'react';

interface HudDialogProps {
  title: string;
  accent: string;
  zIndex?: number;
  children: ReactNode;
}

/** Full-screen modal shell in the HUD style, used by the session dialogs. */
export function HudDialog({ title, accent, zIndex = 10001, children }: HudDialogProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(3, 8, 18, 0.96)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        zIndex,
      }}
    >
      <div
        className="ns-panel"
        style={{
          width: 'min(560px, 100%)',
          padding: '28px',
          borderColor: accent,
          boxShadow: `0 0 40px color-mix(in srgb, ${accent} 25%, transparent)`,
        }}
      >
        <h2 style={{ marginTop: 0, color: accent }}>{title}</h2>
        {children}
      </div>
    </div>
  );
}

export const dialogTextStyle = { color: 'var(--ns-text-muted)', marginBottom: '18px', lineHeight: 1.45 } as const;
export const dialogActionsStyle = { display: 'flex', gap: '12px', justifyContent: 'flex-end', flexWrap: 'wrap' } as const;
