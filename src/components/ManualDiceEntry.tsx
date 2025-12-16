import { useEffect, useMemo } from 'react';

export function ManualDiceEntry({
  count,
  values,
  onChange,
  disabled,
  size = 34,
}: {
  count: number;
  values: Array<number | null>;
  onChange: (values: Array<number | null>) => void;
  disabled?: boolean;
  size?: number;
}) {
  const safeCount = Math.max(0, Math.floor(count));

  // Ensure values array always matches count.
  useEffect(() => {
    if (values.length === safeCount) return;
    const next = Array.from({ length: safeCount }, (_, i) => values[i] ?? null);
    onChange(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [safeCount]);

  const gridTemplateColumns = useMemo(() => {
    // Aim for a compact grid that still reads well.
    const cols = safeCount <= 6 ? safeCount : safeCount <= 12 ? 6 : 8;
    return `repeat(${Math.max(1, cols)}, ${size}px)`;
  }, [safeCount, size]);

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns,
        gap: '8px',
        maxHeight: 220,
        overflowY: safeCount > 24 ? 'auto' : 'visible',
        paddingRight: safeCount > 24 ? 6 : 0,
      }}
      aria-label="Manual dice entry"
    >
      {Array.from({ length: safeCount }, (_, idx) => {
        const value = values[idx];
        return (
          <input
            key={idx}
            className="ns-input"
            inputMode="numeric"
            pattern="[0-9]*"
            disabled={disabled}
            value={value === null ? '' : String(value)}
            onChange={(e) => {
              const raw = e.target.value.trim();
              const next = [...values];
              if (raw === '') {
                next[idx] = null;
                onChange(next);
                return;
              }
              const n = Number(raw);
              if (!Number.isFinite(n)) return;
              const int = Math.floor(n);
              if (int < 1 || int > 10) return;
              next[idx] = int;
              onChange(next);
            }}
            placeholder="-"
            aria-label={`Die ${idx + 1}`}
            style={{
              width: size,
              height: size,
              textAlign: 'center',
              padding: 0,
              fontWeight: 700,
            }}
          />
        );
      })}
    </div>
  );
}
