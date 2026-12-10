import { useEffect, useState } from 'react';
import { loadPlayerStats } from '../../lib/playerStatsData';
import { normalizeName, type PlayerAggregate } from '../../lib/playerStats';

/** All-time numbers for one player, matched by name, for the phone's My Metrics sheet. */
export function MyAllTimeStats({ name }: { name: string }) {
  const [state, setState] = useState<{ me: PlayerAggregate | null } | 'loading' | 'error'>('loading');

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    loadPlayerStats()
      .then((d) => {
        if (cancelled) return;
        const n = normalizeName(name);
        const me = d.players.find((p) => p.history.some((h) => normalizeName(h.name) === n)) ?? null;
        setState({ me });
      })
      .catch(() => !cancelled && setState('error'));
    return () => {
      cancelled = true;
    };
  }, [name]);

  const box = { backgroundColor: '#111827', borderRadius: '8px', padding: '12px' } as const;
  const label = { color: '#14b8a6', fontSize: '12px', marginBottom: '4px' } as const;
  const value = { color: '#f1f5f9', fontSize: '20px', fontWeight: 'bold' } as const;

  if (state === 'loading') return <div style={{ color: '#94a3b8', fontSize: 13 }}>Loading your past games…</div>;
  if (state === 'error') return <div style={{ color: '#94a3b8', fontSize: 13 }}>Could not load past games.</div>;
  const me = state.me;
  if (!me) return <div style={{ color: '#94a3b8', fontSize: 13 }}>No finished games saved under "{name}" yet.</div>;

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
      <div style={box}>
        <div style={label}>Games</div>
        <div style={value}>{me.games}</div>
      </div>
      <div style={box}>
        <div style={label}>Wins</div>
        <div style={value}>
          {me.wins} <span style={{ fontSize: 13, color: '#94a3b8', fontWeight: 400 }}>({Math.round(me.winRate * 100)}%)</span>
        </div>
      </div>
      <div style={box}>
        <div style={label}>Average VP</div>
        <div style={value}>{me.avgVp.toFixed(1)}</div>
      </div>
      <div style={box}>
        <div style={label}>Average turn</div>
        <div style={value}>{me.avgTurnMs ? `${Math.round(me.avgTurnMs / 60000)} min` : '—'}</div>
      </div>
      {me.factions[0] && (
        <div style={{ ...box, gridColumn: '1 / -1' }}>
          <div style={label}>Most played faction</div>
          <div style={{ ...value, fontSize: 16 }}>
            {me.factions[0].faction} · {me.factions[0].games} game{me.factions[0].games === 1 ? '' : 's'}, {me.factions[0].wins} win
            {me.factions[0].wins === 1 ? '' : 's'}
          </div>
        </div>
      )}
    </div>
  );
}
