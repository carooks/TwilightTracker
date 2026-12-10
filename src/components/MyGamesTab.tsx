import { useEffect, useMemo, useState } from 'react';
import type { AuthState } from '../hooks/useSupabaseAuth';
import {
  claimPlayerSlot,
  getLegacyStatsBatch,
  getProfiles,
  listClaimsForGames,
  listCompletedGames,
  listProfiles,
  releaseClaim,
  type CompletedGameRow,
  type LegacyStatsRow,
  type PlayerClaimRow,
} from '../lib/gameArchive';

interface MyGamesTabProps {
  auth: AuthState;
  onRequestSignIn: () => void;
}

type SubTab = 'all' | 'mine' | 'compare';

export function MyGamesTab({ auth, onRequestSignIn }: MyGamesTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('all');
  const [games, setGames] = useState<CompletedGameRow[]>([]);
  const [claims, setClaims] = useState<PlayerClaimRow[]>([]);
  const [profiles, setProfilesMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshTick, setRefreshTick] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      const rows = await listCompletedGames(100);
      if (cancelled) return;
      setGames(rows);
      const ids = rows.map((r) => r.id);
      const cl = await listClaimsForGames(ids);
      if (cancelled) return;
      setClaims(cl);
      // Fetch profiles for anyone with a claim, so we can label rows.
      const userIds = Array.from(new Set(cl.map((c) => c.user_id)));
      const profs = await getProfiles(userIds);
      if (cancelled) return;
      const map: Record<string, string> = {};
      profs.forEach((p) => {
        map[p.id] = p.display_name;
      });
      setProfilesMap(map);
      setLoading(false);
    })().catch(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [refreshTick]);

  const claimsBySlot = useMemo(() => {
    const map = new Map<string, PlayerClaimRow>();
    claims.forEach((c) => {
      map.set(`${c.completed_game_id}:${c.player_slot_id}`, c);
    });
    return map;
  }, [claims]);

  const myGames = useMemo(() => {
    if (!auth.user) return [];
    const myClaims = claims.filter((c) => c.user_id === auth.user!.id);
    const mySet = new Set(myClaims.map((c) => c.completed_game_id));
    return games.filter((g) => mySet.has(g.id));
  }, [games, claims, auth.user]);

  async function handleClaim(gameId: string, slotId: string, name: string) {
    if (!auth.user) {
      onRequestSignIn();
      return;
    }
    const result = await claimPlayerSlot({
      userId: auth.user.id,
      completedGameId: gameId,
      playerSlotId: slotId,
      playerName: name,
    });
    if (result.ok) {
      setMsg(`Claimed slot "${name}".`);
      setRefreshTick((t) => t + 1);
    } else {
      setMsg(result.error ?? 'Claim failed.');
    }
  }

  async function handleRelease(claimId: string) {
    const ok = await releaseClaim(claimId);
    if (ok) {
      setMsg('Claim released.');
      setRefreshTick((t) => t + 1);
    } else {
      setMsg('Release failed.');
    }
  }

  return (
    <div className="ns-panel" style={{ padding: 24, marginTop: 16 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <div className="hud-label" style={{ marginBottom: 4 }}>
            // Legacy Archive
          </div>
          <div
            style={{
              fontFamily: 'var(--ns-font-mono)',
              color: 'var(--ns-accent-cyan)',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              fontSize: '1.05rem',
            }}
          >
            My Games
          </div>
        </div>
        {!auth.user && (
          <button
            type="button"
            className="ns-button ns-button--primary"
            onClick={onRequestSignIn}
          >
            Sign In to Claim
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {(
          [
            { id: 'all', label: 'All Games' },
            { id: 'mine', label: 'My Stats' },
            { id: 'compare', label: 'Compare' },
          ] as { id: SubTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            className={`hud-tab${subTab === t.id ? ' hud-tab--active' : ''}`}
            onClick={() => setSubTab(t.id)}
            type="button"
          >
            {t.label}
          </button>
        ))}
        <button
          type="button"
          className="ns-button ns-button--ghost"
          onClick={() => setRefreshTick((t) => t + 1)}
          style={{ marginLeft: 'auto' }}
          title="Reload from server"
        >
          Refresh
        </button>
      </div>

      {msg && (
        <div
          style={{
            marginBottom: 12,
            padding: 8,
            fontSize: '0.8rem',
            border: '1px solid rgba(34, 211, 238, 0.35)',
            background: 'rgba(34, 211, 238, 0.06)',
            color: 'var(--ns-accent-cyan)',
          }}
        >
          {msg}
        </div>
      )}

      {loading && (
        <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
          Loading archive\u2026
        </div>
      )}

      {!loading && subTab === 'all' && (
        <AllGamesList
          games={games}
          claimsBySlot={claimsBySlot}
          profiles={profiles}
          currentUserId={auth.user?.id ?? null}
          onClaim={handleClaim}
          onRelease={handleRelease}
        />
      )}

      {!loading && subTab === 'mine' && (
        <MyStatsView
          auth={auth}
          myGames={myGames}
          claims={claims}
          onRequestSignIn={onRequestSignIn}
        />
      )}

      {!loading && subTab === 'compare' && (
        <CompareView auth={auth} onRequestSignIn={onRequestSignIn} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// All Games
// ---------------------------------------------------------------------------

interface AllGamesListProps {
  games: CompletedGameRow[];
  claimsBySlot: Map<string, PlayerClaimRow>;
  profiles: Record<string, string>;
  currentUserId: string | null;
  onClaim: (gameId: string, slotId: string, name: string) => void;
  onRelease: (claimId: string) => void;
}

function AllGamesList({
  games,
  claimsBySlot,
  profiles,
  currentUserId,
  onClaim,
  onRelease,
}: AllGamesListProps) {
  if (games.length === 0) {
    return (
      <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
        No completed games yet. Finish a game to see it here.
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {games.map((g) => {
        const summary = g.players_summary ?? [];
        return (
          <div
            key={g.id}
            style={{
              padding: 14,
              border: '1px solid rgba(34, 211, 238, 0.25)',
              background: 'rgba(3, 8, 18, 0.4)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                marginBottom: 10,
              }}
            >
              <div>
                <div className="hud-label">// Game</div>
                <div style={{ fontFamily: 'var(--ns-font-mono)', fontSize: '0.9rem' }}>
                  {new Date(g.ended_at).toLocaleString()}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="hud-label">// Result</div>
                <div style={{ fontSize: '0.9rem' }}>
                  {g.winner_name ? (
                    <>
                      <strong style={{ color: 'var(--ns-accent-cyan)' }}>
                        {g.winner_name}
                      </strong>{' '}
                      &middot; {g.winner_vp ?? '?'} VP &middot; R{g.total_rounds}
                    </>
                  ) : (
                    <span style={{ color: 'var(--ns-text-muted)' }}>
                      No winner recorded
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                gap: 8,
              }}
            >
              {summary.map((slot) => {
                const key = `${g.id}:${slot.id}`;
                const claim = claimsBySlot.get(key);
                const isMine = claim?.user_id === currentUserId;
                const claimant = claim ? profiles[claim.user_id] : null;
                return (
                  <div
                    key={slot.id}
                    style={{
                      padding: 8,
                      border: '1px solid rgba(34, 211, 238, 0.15)',
                      background: 'rgba(11, 16, 32, 0.6)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: 'var(--ns-font-mono)',
                        fontSize: '0.85rem',
                        color: slot.color || 'var(--ns-accent-cyan)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                      }}
                    >
                      {slot.name}
                    </div>
                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--ns-text-muted)',
                      }}
                    >
                      {slot.faction} &middot; {slot.victoryPoints} VP
                    </div>
                    {claim ? (
                      <div
                        style={{
                          fontSize: '0.72rem',
                          marginTop: 4,
                          color: isMine ? 'var(--ns-accent-cyan)' : 'var(--ns-text-muted)',
                        }}
                      >
                        {isMine ? '\u2713 You' : `Claimed by ${claimant ?? 'someone'}`}
                        {isMine && (
                          <button
                            type="button"
                            onClick={() => onRelease(claim.id)}
                            className="ns-button ns-button--ghost"
                            style={{
                              marginLeft: 8,
                              padding: '2px 6px',
                              fontSize: '0.7rem',
                            }}
                          >
                            Release
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onClaim(g.id, slot.id, slot.name)}
                        className="ns-button ns-button--primary"
                        style={{
                          marginTop: 4,
                          padding: '4px 8px',
                          fontSize: '0.75rem',
                          alignSelf: 'flex-start',
                        }}
                      >
                        Claim as me
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// My Stats
// ---------------------------------------------------------------------------

interface MyStatsViewProps {
  auth: AuthState;
  myGames: CompletedGameRow[];
  claims: PlayerClaimRow[];
  onRequestSignIn: () => void;
}

function MyStatsView({ auth, myGames, claims, onRequestSignIn }: MyStatsViewProps) {
  const stats = useMyAggregatedStats(auth.user?.id ?? null, myGames, claims);

  if (!auth.user) {
    return (
      <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
        <p style={{ marginBottom: 12 }}>Sign in to see your legacy stats.</p>
        <button
          type="button"
          className="ns-button ns-button--primary"
          onClick={onRequestSignIn}
        >
          Sign In
        </button>
      </div>
    );
  }

  if (myGames.length === 0) {
    return (
      <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
        You haven\u2019t claimed any player slots yet. Head over to{' '}
        <strong>All Games</strong> and claim your entries.
      </div>
    );
  }

  return (
    <div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: 10,
          marginBottom: 20,
        }}
      >
        <StatCard label="Games" value={String(stats.gamesPlayed)} />
        <StatCard label="Wins" value={String(stats.wins)} />
        <StatCard
          label="Win Rate"
          value={
            stats.gamesPlayed
              ? `${Math.round((stats.wins / stats.gamesPlayed) * 100)}%`
              : '\u2014'
          }
        />
        <StatCard label="Avg VP" value={stats.avgVp.toFixed(1)} />
        <StatCard label="Best VP" value={String(stats.bestVp)} />
        <StatCard
          label="Total Time"
          value={formatDuration(stats.totalTimeMs)}
        />
      </div>

      <div className="hud-label" style={{ marginBottom: 6 }}>
        // Faction Preference
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: 6,
          marginBottom: 20,
        }}
      >
        {stats.factionCounts.length === 0 ? (
          <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.85rem' }}>
            No faction data yet.
          </div>
        ) : (
          stats.factionCounts.map((row) => (
            <div
              key={row.faction}
              style={{
                padding: 8,
                border: '1px solid rgba(34, 211, 238, 0.15)',
                background: 'rgba(11, 16, 32, 0.6)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: 'var(--ns-text-muted)' }}>
                {row.faction}
              </div>
              <div
                style={{
                  fontFamily: 'var(--ns-font-mono)',
                  color: 'var(--ns-accent-cyan)',
                  fontSize: '1rem',
                }}
              >
                {row.count} game{row.count === 1 ? '' : 's'}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="hud-label" style={{ marginBottom: 6 }}>
        // Games
      </div>
      <div style={{ display: 'grid', gap: 6 }}>
        {stats.rows.map((r) => (
          <div
            key={r.gameId}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              gap: 12,
              padding: 8,
              border: '1px solid rgba(34, 211, 238, 0.15)',
              background: 'rgba(11, 16, 32, 0.6)',
              fontSize: '0.85rem',
            }}
          >
            <div>
              <div style={{ fontFamily: 'var(--ns-font-mono)' }}>
                {new Date(r.endedAt).toLocaleDateString()}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ns-text-muted)' }}>
                as {r.name} &middot; {r.faction}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div>
                {r.vp} VP {r.won && <span style={{ color: '#f59e0b' }}>&#9733; Win</span>}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ns-text-muted)' }}>
                R{r.rounds} &middot; {formatDuration(r.durationMs)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        padding: 10,
        border: '1px solid rgba(34, 211, 238, 0.25)',
        background: 'rgba(11, 16, 32, 0.6)',
      }}
    >
      <div className="hud-label">// {label}</div>
      <div
        style={{
          fontFamily: 'var(--ns-font-mono)',
          color: 'var(--ns-accent-cyan)',
          fontSize: '1.25rem',
          letterSpacing: '0.08em',
        }}
      >
        {value}
      </div>
    </div>
  );
}

function useMyAggregatedStats(
  userId: string | null,
  myGames: CompletedGameRow[],
  claims: PlayerClaimRow[]
) {
  return useMemo(() => {
    const myClaims = userId ? claims.filter((c) => c.user_id === userId) : [];
    const claimByGame = new Map<string, PlayerClaimRow>();
    myClaims.forEach((c) => claimByGame.set(c.completed_game_id, c));

    let wins = 0;
    let vpSum = 0;
    let vpMax = 0;
    let timeSum = 0;
    const factionMap = new Map<string, number>();
    const rows: Array<{
      gameId: string;
      endedAt: string;
      name: string;
      faction: string;
      vp: number;
      won: boolean;
      rounds: number;
      durationMs: number;
    }> = [];

    myGames.forEach((g) => {
      const claim = claimByGame.get(g.id);
      if (!claim) return;
      const slot = g.players_summary.find((s) => s.id === claim.player_slot_id);
      if (!slot) return;

      const vp = slot.victoryPoints ?? 0;
      const won = g.winner_player_id === slot.id;
      vpSum += vp;
      vpMax = Math.max(vpMax, vp);
      if (won) wins += 1;
      timeSum += g.duration_ms ?? 0;
      if (slot.faction) {
        factionMap.set(slot.faction, (factionMap.get(slot.faction) ?? 0) + 1);
      }
      rows.push({
        gameId: g.id,
        endedAt: g.ended_at,
        name: slot.name,
        faction: slot.faction,
        vp,
        won,
        rounds: g.total_rounds,
        durationMs: g.duration_ms,
      });
    });

    rows.sort((a, b) => (a.endedAt < b.endedAt ? 1 : -1));

    const factionCounts = Array.from(factionMap.entries())
      .map(([faction, count]) => ({ faction, count }))
      .sort((a, b) => b.count - a.count);

    return {
      gamesPlayed: rows.length,
      wins,
      avgVp: rows.length ? vpSum / rows.length : 0,
      bestVp: vpMax,
      totalTimeMs: timeSum,
      factionCounts,
      rows,
    };
  }, [myGames, claims, userId]);
}

// ---------------------------------------------------------------------------
// Compare
// ---------------------------------------------------------------------------

interface CompareViewProps {
  auth: AuthState;
  onRequestSignIn: () => void;
}

function CompareView({ auth, onRequestSignIn }: CompareViewProps) {
  const [users, setUsers] = useState<{ id: string; display_name: string }[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [rows, setRows] = useState<LegacyStatsRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await listProfiles(200);
      if (cancelled) return;
      setUsers(list);
      const initial = [auth.user?.id, ...list.slice(0, 2).map((p) => p.id)]
        .filter((v): v is string => !!v);
      const dedup = Array.from(new Set(initial)).slice(0, 4);
      setSelected(dedup);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [auth.user?.id]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (selected.length === 0) {
        setRows([]);
        return;
      }
      const batch = await getLegacyStatsBatch(selected);
      if (!cancelled) setRows(batch);
    })();
    return () => {
      cancelled = true;
    };
  }, [selected]);

  if (!auth.user) {
    return (
      <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
        <p style={{ marginBottom: 12 }}>Sign in to see the compare view.</p>
        <button
          type="button"
          className="ns-button ns-button--primary"
          onClick={onRequestSignIn}
        >
          Sign In
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
        Loading commanders\u2026
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div style={{ color: 'var(--ns-text-muted)', fontSize: '0.9rem' }}>
        No other commanders have signed in yet. Invite someone to compare stats.
      </div>
    );
  }

  const nameOf = (id: string) =>
    users.find((u) => u.id === id)?.display_name ?? id.slice(0, 6);

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  }

  return (
    <div>
      <div className="hud-label" style={{ marginBottom: 6 }}>
        // Pick up to 4 commanders
      </div>
      <div
        style={{
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
          marginBottom: 16,
        }}
      >
        {users.map((u) => {
          const on = selected.includes(u.id);
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => toggle(u.id)}
              className={`ns-button ${on ? 'ns-button--primary' : 'ns-button--ghost'}`}
              style={{ fontSize: '0.8rem', padding: '4px 10px' }}
            >
              {u.display_name}
            </button>
          );
        })}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '0.85rem',
          }}
        >
          <thead>
            <tr style={{ textAlign: 'left', color: 'var(--ns-text-muted)' }}>
              <th style={cellStyle}>Commander</th>
              <th style={cellStyle}>Games</th>
              <th style={cellStyle}>Wins</th>
              <th style={cellStyle}>Win %</th>
              <th style={cellStyle}>Avg VP</th>
              <th style={cellStyle}>Best VP</th>
              <th style={cellStyle}>Last Played</th>
            </tr>
          </thead>
          <tbody>
            {selected.map((id) => {
              const row = rows.find((r) => r.user_id === id);
              const games = row?.games_played ?? 0;
              const wins = row?.wins ?? 0;
              return (
                <tr key={id} style={{ borderTop: '1px solid rgba(34, 211, 238, 0.15)' }}>
                  <td style={cellStyle}>{nameOf(id)}</td>
                  <td style={cellStyle}>{games}</td>
                  <td style={cellStyle}>{wins}</td>
                  <td style={cellStyle}>
                    {games ? `${Math.round((wins / games) * 100)}%` : '\u2014'}
                  </td>
                  <td style={cellStyle}>{row ? Number(row.avg_vp).toFixed(1) : '\u2014'}</td>
                  <td style={cellStyle}>{row?.best_vp ?? '\u2014'}</td>
                  <td style={cellStyle}>
                    {row?.last_played_at
                      ? new Date(row.last_played_at).toLocaleDateString()
                      : '\u2014'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const cellStyle: React.CSSProperties = {
  padding: '6px 10px',
  fontFamily: 'var(--ns-font-mono)',
  letterSpacing: '0.05em',
};

function formatDuration(ms: number): string {
  if (!ms || ms < 0) return '\u2014';
  const totalMinutes = Math.floor(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}
