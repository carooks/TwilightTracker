import { useEffect, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { factionColor } from '../../lib/factions';
import { loadPlayerStats, type PlayerStatsData } from '../../lib/playerStatsData';
import { normalizeName, type GameRecord, type PlayerAggregate } from '../../lib/playerStats';

const muted = '#94a3b8';
const faint = '#64748b';
const text = '#e5e7eb';

function fmtDate(iso: string) {
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function fmtMinutes(ms: number | null | undefined) {
  if (!ms) return '—';
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
}

function ordinal(n: number) {
  const r = Math.round(n * 10) / 10;
  if (!Number.isInteger(r)) return r.toFixed(1);
  const s = ['th', 'st', 'nd', 'rd'];
  const v = r % 100;
  return `${r}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div style={{ background: 'rgba(17, 24, 39, 0.55)', border: '1px solid rgba(148, 163, 184, 0.18)', borderRadius: 8, padding: '10px 12px' }}>
      <div style={{ color: muted, fontSize: 12 }}>{label}</div>
      <div style={{ color: text, fontSize: 20, fontWeight: 700 }}>{value}</div>
      {sub && <div style={{ color: faint, fontSize: 11 }}>{sub}</div>}
    </div>
  );
}

function FactionDot({ name }: { name: string }) {
  return <span aria-hidden style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: factionColor(name), marginRight: 6 }} />;
}

function PlayerDetail({ player, games, onBack }: { player: PlayerAggregate; games: GameRecord[]; onBack: () => void }) {
  const byId = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  return (
    <div>
      <button type="button" className="ns-button ns-button--ghost" onClick={onBack} style={{ marginBottom: 10 }}>
        ← All players
      </button>
      <h3 style={{ margin: '0 0 4px', color: text }}>{player.name}</h3>
      <div style={{ color: faint, fontSize: 12, marginBottom: 12 }}>
        Last played {fmtDate(player.lastPlayed)}
        {player.userId ? ' · claimed account' : ''}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        <Stat label="Games" value={player.games} />
        <Stat label="Wins" value={player.wins} sub={`${Math.round(player.winRate * 100)}% win rate`} />
        <Stat label="Average VP" value={player.avgVp.toFixed(1)} sub={`Best ${player.bestVp}`} />
        <Stat label="Average finish" value={ordinal(player.avgPlace)} />
        <Stat label="Average turn" value={fmtMinutes(player.avgTurnMs)} sub={player.turns ? `${player.turns} turns timed` : 'Tracker games only'} />
        <Stat label="Objectives" value={player.publicObjectives + player.secretObjectives} sub={`${player.publicObjectives} public, ${player.secretObjectives} secret`} />
        <Stat
          label="Battles won"
          value={player.battlesFought ? `${player.battlesWon}/${player.battlesFought}` : '—'}
          sub={player.battlesFought ? `${Math.round((player.battlesWon / player.battlesFought) * 100)}%` : undefined}
        />
      </div>

      {player.factions.length > 0 && (
        <>
          <h4 style={{ color: muted, margin: '16px 0 6px', fontSize: 13 }}>Factions</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {player.factions.map((f) => (
              <span key={f.faction} style={{ border: '1px solid #1f2937', borderRadius: 999, padding: '3px 10px', fontSize: 12, color: text }}>
                <FactionDot name={f.faction} />
                {f.faction} · {f.games} game{f.games === 1 ? '' : 's'}
                {f.wins ? `, ${f.wins} win${f.wins === 1 ? '' : 's'}` : ''}
              </span>
            ))}
          </div>
        </>
      )}

      <h4 style={{ color: muted, margin: '16px 0 6px', fontSize: 13 }}>Game by game</h4>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {player.history.map((h) => {
          const g = byId.get(h.gameId);
          const winner = g?.players.find((p) => p.isWinner);
          return (
            <div key={h.gameId} style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', borderTop: '1px solid #1f2937', paddingTop: 6, fontSize: 13 }}>
              <span style={{ color: faint, minWidth: 96 }}>{fmtDate(h.playedAt)}</span>
              <span style={{ color: text, flex: '1 1 140px' }}>
                <FactionDot name={h.faction} />
                {h.faction || 'Unknown faction'}
              </span>
              <span style={{ color: '#fbbf24', fontWeight: 700 }}>{h.vp} VP</span>
              <span style={{ color: h.isWinner ? '#4ade80' : muted, minWidth: 90 }}>
                {h.isWinner ? 'Won' : `${ordinal(h.place)} of ${h.playerCount}`}
              </span>
              {!h.isWinner && winner && <span style={{ color: faint, fontSize: 12 }}>won by {winner.name}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MatchList({ games, onPlayer }: { games: GameRecord[]; onPlayer: (gameId: string, name: string) => void }) {
  if (!games.length) return <div style={{ color: faint }}>No finished games yet.</div>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {games.map((g) => (
        <div key={g.id} className="ns-panel" style={{ padding: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ color: text, fontWeight: 700 }}>{fmtDate(g.playedAt)}</div>
            <div style={{ color: muted, fontSize: 12 }}>
              {[g.rounds ? `${g.rounds} rounds` : null, g.durationMs ? fmtMinutes(g.durationMs) : null, g.source === 'logged' ? 'logged by hand' : null]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8 }}>
            {[...g.players]
              .sort((a, b) => a.place - b.place)
              .map((p) => (
                <button
                  type="button"
                  key={`${g.id}-${p.key}-${p.name}`}
                  onClick={() => onPlayer(g.id, p.name)}
                  style={{
                    textAlign: 'left',
                    cursor: 'pointer',
                    background: 'rgba(17, 24, 39, 0.55)',
                    border: `1px solid ${p.isWinner ? '#fbbf24' : 'rgba(148, 163, 184, 0.18)'}`,
                    borderRadius: 8,
                    padding: '8px 10px',
                    color: text,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {p.name}
                    {p.isWinner ? ' 👑' : ''}
                  </div>
                  <div style={{ color: muted, fontSize: 12 }}>
                    <FactionDot name={p.faction} />
                    {p.faction || 'Unknown faction'}
                  </div>
                  <div style={{ color: '#fbbf24', fontWeight: 700 }}>
                    {p.vp} VP
                    {p.timeMs && p.turns ? (
                      <span style={{ color: faint, fontWeight: 400, fontSize: 11 }}> · {fmtMinutes(p.timeMs / p.turns)}/turn</span>
                    ) : null}
                  </div>
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

type SortKey = 'wins' | 'winRate' | 'games' | 'avgVp' | 'avgTurnMs';
const SORTS: { key: SortKey; label: string }[] = [
  { key: 'wins', label: 'Wins' },
  { key: 'winRate', label: 'Win %' },
  { key: 'games', label: 'Games' },
  { key: 'avgVp', label: 'Avg VP' },
  { key: 'avgTurnMs', label: 'Avg turn' },
];

function Leaderboard({ players, onPick }: { players: PlayerAggregate[]; onPick: (key: string) => void }) {
  const [sort, setSort] = useState<SortKey>('wins');
  const sorted = useMemo(() => {
    const val = (p: PlayerAggregate) => (sort === 'avgTurnMs' ? -(p.avgTurnMs ?? Infinity) : p[sort]);
    return [...players].sort((a, b) => val(b) - val(a) || b.wins - a.wins || b.games - a.games);
  }, [players, sort]);
  if (!players.length) return <div style={{ color: faint }}>No finished games yet. Games are saved here when you end a game in the tracker.</div>;
  const th = (k: SortKey, label: string) => (
    <th style={{ textAlign: 'right', padding: '6px 8px', whiteSpace: 'nowrap' }}>
      <button
        type="button"
        onClick={() => setSort(k)}
        style={{ background: 'none', border: 'none', color: sort === k ? '#22d3ee' : muted, cursor: 'pointer', font: 'inherit', padding: 0 }}
        aria-pressed={sort === k}
      >
        {label}
        {sort === k ? ' ↓' : ''}
      </button>
    </th>
  );
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, color: text }}>
        <thead>
          <tr style={{ color: muted, fontSize: 12 }}>
            <th style={{ textAlign: 'left', padding: '6px 8px' }}>Player</th>
            {SORTS.map((s) => th(s.key, s.label))}
            <th style={{ textAlign: 'left', padding: '6px 8px' }}>Top faction</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((p) => (
            <tr key={p.key} onClick={() => onPick(p.key)} style={{ borderTop: '1px solid #1f2937', cursor: 'pointer' }}>
              <td style={{ padding: '8px', fontWeight: 600 }}>
                <button type="button" onClick={() => onPick(p.key)} style={{ background: 'none', border: 'none', color: text, font: 'inherit', cursor: 'pointer', padding: 0, textAlign: 'left' }}>
                  {p.name}
                </button>
              </td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{p.wins}</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{Math.round(p.winRate * 100)}%</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{p.games}</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{p.avgVp.toFixed(1)}</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{fmtMinutes(p.avgTurnMs)}</td>
              <td style={{ padding: '8px', color: muted, whiteSpace: 'nowrap' }}>
                {p.factions[0] ? (
                  <>
                    <FactionDot name={p.factions[0].faction} />
                    {p.factions[0].faction}
                  </>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** All-time player stats and match history, from both saved-game sources. */
export function PlayerStatsView({ supabase, refreshKey = 0, signedIn }: { supabase: SupabaseClient | null; refreshKey?: number; signedIn: boolean }) {
  const [data, setData] = useState<PlayerStatsData | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<'players' | 'matches'>('players');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(false);
    loadPlayerStats(supabase)
      .then((d) => !cancelled && setData(d))
      .catch(() => !cancelled && setError(true));
    return () => {
      cancelled = true;
    };
  }, [supabase, refreshKey, signedIn]);

  const player = data?.players.find((p) => p.key === selected);
  const totalGames = data?.games.length ?? 0;

  const pickPlayer = (gameId: string, name: string) => {
    const n = normalizeName(name);
    const target = data?.players.find((p) => p.history.some((h) => h.gameId === gameId && normalizeName(h.name) === n));
    if (target) {
      setSelected(target.key);
      setTab('players');
    }
  };

  return (
    <div className="ns-panel" style={{ padding: 16, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
        <div>
          <div style={{ color: text, fontWeight: 700 }}>Player stats</div>
          <div style={{ color: faint, fontSize: 12 }}>
            {data ? `${totalGames} finished game${totalGames === 1 ? '' : 's'}, ${data.players.length} player${data.players.length === 1 ? '' : 's'}` : 'Loading…'}
          </div>
        </div>
        <div className="hud-tabs" role="tablist" style={{ display: 'flex', gap: 6 }}>
          {(['players', 'matches'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className={`hud-tab${tab === t ? ' hud-tab--active' : ''}`}
              onClick={() => {
                setTab(t);
                setSelected(null);
              }}
            >
              {t === 'players' ? 'All players' : 'Matches'}
            </button>
          ))}
        </div>
      </div>

      {error && <div style={{ color: '#fca5a5' }}>Could not load saved games. Check your connection and try again.</div>}
      {!data && !error && <div style={{ color: muted }}>Loading saved games…</div>}
      {data && tab === 'players' && !player && <Leaderboard players={data.players} onPick={setSelected} />}
      {data && tab === 'players' && player && <PlayerDetail player={player} games={data.games} onBack={() => setSelected(null)} />}
      {data && tab === 'matches' && <MatchList games={data.games} onPlayer={pickPlayer} />}

      {data && data.missing.includes('logged') && !signedIn && (
        <div style={{ color: faint, fontSize: 12, marginTop: 12 }}>Sign in above to include games logged by hand.</div>
      )}
    </div>
  );
}
