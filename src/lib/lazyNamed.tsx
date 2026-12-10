import { ComponentType, lazy, LazyExoticComponent, Suspense } from 'react';

/**
 * Lazy-load a named export so heavy screens (battles, charts, Pixi canvas,
 * QR codes) are split out of the main bundle and fetched on first use.
 */
export function lazyNamed<M extends Record<string, unknown>, K extends keyof M>(
  loader: () => Promise<M>,
  name: K
): LazyExoticComponent<M[K] extends ComponentType<any> ? M[K] : never> {
  return lazy(() => loader().then((m) => ({ default: m[name] as any })));
}

export function LoadingPanel({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      className="ns-panel"
      role="status"
      aria-live="polite"
      style={{ padding: 24, color: 'var(--ns-text-muted)', fontFamily: 'var(--ns-font-mono)', letterSpacing: '0.12em' }}
    >
      {label}
    </div>
  );
}

export { Suspense };
