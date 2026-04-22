import { useEffect, useMemo, useState } from 'react';
import { getSupabaseBrowserClient, supabaseBrowserConfigError } from '../lib/supabaseBrowser';
import type { Session } from '@supabase/supabase-js';
import { useToast } from '../hooks/useToast';

type PlayerProfile = {
  user_id: string;
  display_name: string;
};

type DraftPlayerResult = {
  playerProfileId: string | null;
  playerName: string;
  faction: string;
  points: number;
};

type LastCompletedGameDraft = {
  playedAt: string; // YYYY-MM-DD
  durationMinutes: number | null;
  roomCode: string | null;
  notes: string;
  results: Array<{ playerName: string; faction: string; points: number }>;
};

const DRAFT_STORAGE_KEY = 'tt-last-completed-game-draft';

export function MetricsDashboard({ onBack }: { onBack: () => void }) {
  const toast = useToast();

  const [session, setSession] = useState<Session | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [email, setEmail] = useState('');
  const [isSendingLink, setIsSendingLink] = useState(false);

  const [profiles, setProfiles] = useState<PlayerProfile[]>([]);
  const [myDisplayName, setMyDisplayName] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [hasProfileRow, setHasProfileRow] = useState(false);

  const [draftPlayedAt, setDraftPlayedAt] = useState('');
  const [draftDurationMinutes, setDraftDurationMinutes] = useState<number | ''>('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftRoomCode, setDraftRoomCode] = useState('');
  const [draftPlayers, setDraftPlayers] = useState<DraftPlayerResult[]>([]);
  const [isSavingGame, setIsSavingGame] = useState(false);

  const [historySessions, setHistorySessions] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const configError = supabaseBrowserConfigError;

  const supabase = useMemo(() => {
    if (configError) return null;
    return getSupabaseBrowserClient();
  }, [configError]);

  useEffect(() => {
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      setSession(data.session);
      setIsAuthLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
    });

    return () => {
      cancelled = true;
      sub?.subscription?.unsubscribe();
    };
  }, [supabase]);

  const loadProfiles = async () => {
    if (!supabase || !session) return;
    const { data, error } = await supabase
      .from('tt_player_profiles')
      .select('user_id,display_name')
      .order('display_name', { ascending: true });

    if (error) {
      console.warn('Failed to load profiles:', error);
      return;
    }

    setProfiles((data || []) as PlayerProfile[]);

    const mine = (data || []).find((p: any) => p.user_id === session.user.id);
    if (mine) {
      setHasProfileRow(true);
      setMyDisplayName(mine.display_name);
    } else {
      setHasProfileRow(false);
      setMyDisplayName('');
    }
  };

  const loadDraftFromStorage = () => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw) as LastCompletedGameDraft;
      if (!parsed || typeof parsed !== 'object') return false;

      setDraftPlayedAt(typeof parsed.playedAt === 'string' ? parsed.playedAt : '');
      setDraftDurationMinutes(
        typeof parsed.durationMinutes === 'number' ? parsed.durationMinutes : (parsed.durationMinutes === null ? '' : '')
      );
      setDraftNotes(typeof parsed.notes === 'string' ? parsed.notes : '');
      setDraftRoomCode(typeof parsed.roomCode === 'string' ? parsed.roomCode : '');

      const results = Array.isArray(parsed.results) ? parsed.results : [];
      setDraftPlayers(
        results
          .filter((r) => r && typeof r === 'object')
          .map((r: any) => ({
            playerProfileId: null,
            playerName: String(r.playerName || ''),
            faction: String(r.faction || ''),
            points: Number(r.points || 0),
          }))
          .filter((r) => r.playerName)
      );

      return true;
    } catch {
      return false;
    }
  };

  const autoMapDraftPlayersToProfiles = (nextProfiles: PlayerProfile[]) => {
    if (!draftPlayers.length) return;
    const byName = new Map(nextProfiles.map((p) => [p.display_name.toLowerCase(), p.user_id] as const));
    setDraftPlayers((prev) =>
      prev.map((r) => {
        if (r.playerProfileId) return r;
        const mapped = byName.get(r.playerName.toLowerCase());
        return mapped ? { ...r, playerProfileId: mapped } : r;
      })
    );
  };

  const loadHistory = async () => {
    if (!supabase || !session) return;
    setIsLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from('tt_game_sessions')
        .select('id,played_at,duration_minutes,room_code,notes,created_at,tt_game_results(player_profile_id,player_name,faction,points,is_winner)')
        .order('played_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setHistorySessions(Array.isArray(data) ? data : []);
    } catch (e) {
      console.warn('Failed to load history:', e);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (!session) return;
    loadProfiles();
    loadDraftFromStorage();
  }, [session]);

  useEffect(() => {
    if (profiles.length) autoMapDraftPlayersToProfiles(profiles);
  }, [profiles]);

  useEffect(() => {
    if (!session) return;
    loadHistory();
  }, [session]);

  const isReadyToSaveGame = useMemo(() => {
    if (!session) return false;
    if (!draftPlayedAt) return false;
    if (!draftPlayers.length) return false;
    // playerProfileId is optional (unclaimed). We still require name+faction to log.
    return draftPlayers.every((p) => p.playerName && p.faction);
  }, [session, draftPlayedAt, draftPlayers]);

  const saveProfile = async () => {
    if (!supabase || !session) return;
    const display = myDisplayName.trim();
    if (!display) {
      toast.error('Enter a display name');
      return;
    }

    setIsSavingProfile(true);
    try {
      const payload = { user_id: session.user.id, display_name: display };

      const { error } = await supabase
        .from('tt_player_profiles')
        .upsert(payload, { onConflict: 'user_id' });

      if (error) {
        // Common error: name already taken (case-insensitive unique index)
        throw error;
      }

      toast.success('Saved display name');
      await loadProfiles();
    } catch (e: any) {
      const msg = typeof e?.message === 'string' ? e.message : 'Could not save display name';
      toast.error(msg);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const sendMagicLink = async () => {
    if (!supabase) return;
    const trimmed = email.trim();
    if (!trimmed) {
      toast.error('Enter your email');
      return;
    }

    setIsSendingLink(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmed,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      toast.success('Magic link sent — check your email');
    } catch (e: any) {
      const msg = typeof e?.message === 'string' ? e.message : 'Failed to send magic link';
      toast.error(msg);
    } finally {
      setIsSendingLink(false);
    }
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setProfiles([]);
    setHistorySessions([]);
  };

  const saveGameToHistory = async () => {
    if (!supabase || !session) return;
    if (!isReadyToSaveGame) {
      toast.error('Fill date and map all players to profiles');
      return;
    }

    setIsSavingGame(true);
    try {
      const playedAt = draftPlayedAt;
      const durationMinutes = typeof draftDurationMinutes === 'number' ? draftDurationMinutes : (draftDurationMinutes === '' ? null : Number(draftDurationMinutes));
      const roomCode = draftRoomCode.trim() ? draftRoomCode.trim().toUpperCase() : null;
      const notes = draftNotes.trim() ? draftNotes.trim() : null;

      const pointsMax = Math.max(...draftPlayers.map((p) => p.points));

      const { data: sessionRow, error: sessionErr } = await supabase
        .from('tt_game_sessions')
        .insert({
          created_by: session.user.id,
          played_at: playedAt,
          duration_minutes: durationMinutes,
          room_code: roomCode,
          notes,
        })
        .select('id')
        .single();

      if (sessionErr) throw sessionErr;

      const sessionId = sessionRow.id;
      const resultsPayload = draftPlayers.map((p) => ({
        session_id: sessionId,
        player_profile_id: p.playerProfileId,
        player_name: p.playerName,
        faction: p.faction,
        points: p.points,
        is_winner: p.points === pointsMax,
      }));

      const { error: resultsErr } = await supabase
        .from('tt_game_results')
        .insert(resultsPayload as any);

      if (resultsErr) throw resultsErr;

      toast.success('Saved game to history');
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      setDraftPlayers([]);
      setDraftPlayedAt('');
      setDraftDurationMinutes('');
      setDraftNotes('');
      setDraftRoomCode('');
      await loadHistory();
    } catch (e: any) {
      const msg = typeof e?.message === 'string' ? e.message : 'Could not save game';
      toast.error(msg);
    } finally {
      setIsSavingGame(false);
    }
  };

  const claimPastGames = async () => {
    if (!supabase || !session) return;
    try {
      const { data, error } = await supabase.rpc('tt_claim_past_results');
      if (error) throw error;

      const n = typeof data === 'number' ? data : Number(data || 0);
      if (n > 0) toast.success(`Claimed ${n} result${n === 1 ? '' : 's'}`);
      else toast.info('No unclaimed results matched your display name');

      await loadHistory();
    } catch (e: any) {
      const msg = typeof e?.message === 'string' ? e.message : 'Could not claim past results';
      toast.error(msg);
    }
  };

  const renderPanel = (children: any) => (
    <div className="ns-panel" style={{ padding: 16, marginBottom: 12 }}>
      {children}
    </div>
  );

  if (configError) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#050814', padding: 20 }}>
        {renderPanel(
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <h2 style={{ margin: 0, color: '#fbbf24' }}>Metrics</h2>
              <button className="ns-button ns-button--ghost" onClick={onBack}>Back</button>
            </div>
            <div style={{ marginTop: 10, color: '#fca5a5' }}>{configError}</div>
          </>
        )}
      </div>
    );
  }

  if (isAuthLoading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#050814', padding: 20, color: '#94a3b8' }}>
        Loading…
      </div>
    );
  }

  if (!session) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#050814', padding: 20 }}>
        {renderPanel(
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
              <h2 style={{ margin: 0, color: '#fbbf24' }}>Metrics</h2>
              <button className="ns-button ns-button--ghost" onClick={onBack}>Back</button>
            </div>

            <div style={{ marginTop: 10, color: '#94a3b8', lineHeight: 1.5 }}>
              Sign in to save games and see your personal history.
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <input
                className="ns-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={{ flex: '1 1 260px' }}
              />
              <button
                className="ns-button ns-button--primary"
                onClick={sendMagicLink}
                disabled={isSendingLink}
              >
                {isSendingLink ? 'Sending…' : 'Send magic link'}
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#050814', padding: 20 }}>
      {renderPanel(
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2 style={{ margin: 0, color: '#fbbf24' }}>Metrics</h2>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="ns-button ns-button--ghost" onClick={onBack}>Back</button>
              <button className="ns-button ns-button--ghost" onClick={signOut}>Sign out</button>
            </div>
          </div>
          <div style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>Signed in</div>
        </>
      )}

      {!hasProfileRow && (
        <>
          {renderPanel(
            <>
              <div style={{ color: '#e5e7eb', fontWeight: 700, marginBottom: 8 }}>Set your display name</div>
              <div style={{ color: '#94a3b8', marginBottom: 10, lineHeight: 1.5 }}>
                This is what other hosts will select when logging games.
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  className="ns-input"
                  value={myDisplayName}
                  onChange={(e) => setMyDisplayName(e.target.value)}
                  placeholder="Chad"
                  style={{ flex: '1 1 240px' }}
                />
                <button
                  className="ns-button ns-button--primary"
                  onClick={saveProfile}
                  disabled={isSavingProfile}
                >
                  {isSavingProfile ? 'Saving…' : 'Save'}
                </button>
              </div>
            </>
          )}
        </>
      )}

      {hasProfileRow && (
        <>
          {renderPanel(
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                <div>
                  <div style={{ color: '#e5e7eb', fontWeight: 700 }}>Profile</div>
                  <div style={{ color: '#94a3b8', fontSize: 12, marginTop: 4 }}>
                    Display name: <span style={{ color: '#e5e7eb', fontWeight: 600 }}>{myDisplayName}</span>
                  </div>
                </div>
                <button className="ns-button ns-button--ghost" onClick={claimPastGames}>
                  Claim past games
                </button>
              </div>
              <div style={{ color: '#64748b', fontSize: 12, marginTop: 10, lineHeight: 1.4 }}>
                Claims any previously logged results where the saved player name matches your display name.
              </div>
            </>
          )}

          {renderPanel(
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ color: '#e5e7eb', fontWeight: 700 }}>Log completed game</div>
                <button
                  className="ns-button ns-button--ghost"
                  onClick={() => {
                    const ok = loadDraftFromStorage();
                    if (ok) toast.success('Loaded draft from last game');
                    else toast.info('No local draft found yet');
                  }}
                >
                  Load draft
                </button>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginTop: 12 }}>
                <label style={{ color: '#94a3b8', fontSize: 12 }}>
                  Date
                  <input
                    className="ns-input"
                    type="date"
                    value={draftPlayedAt}
                    onChange={(e) => setDraftPlayedAt(e.target.value)}
                    style={{ width: '100%', marginTop: 6 }}
                  />
                </label>
                <label style={{ color: '#94a3b8', fontSize: 12 }}>
                  Duration (minutes)
                  <input
                    className="ns-input"
                    type="number"
                    min={0}
                    value={draftDurationMinutes}
                    onChange={(e) => setDraftDurationMinutes(e.target.value === '' ? '' : Number(e.target.value))}
                    style={{ width: '100%', marginTop: 6 }}
                  />
                </label>
                <label style={{ color: '#94a3b8', fontSize: 12 }}>
                  Room code (optional)
                  <input
                    className="ns-input"
                    value={draftRoomCode}
                    onChange={(e) => setDraftRoomCode(e.target.value)}
                    placeholder="ABC123"
                    style={{ width: '100%', marginTop: 6, fontFamily: 'monospace', letterSpacing: 2, textTransform: 'uppercase' }}
                    maxLength={6}
                  />
                </label>
              </div>

              <label style={{ display: 'block', color: '#94a3b8', fontSize: 12, marginTop: 10 }}>
                Notes
                <textarea
                  className="ns-input"
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  style={{ width: '100%', marginTop: 6, minHeight: 80 }}
                />
              </label>

              <div style={{ marginTop: 14, color: '#e5e7eb', fontWeight: 700 }}>Players</div>
              {draftPlayers.length === 0 ? (
                <div style={{ marginTop: 8, color: '#64748b' }}>
                  No draft loaded yet. End a game on this device or click “Load draft”.
                </div>
              ) : (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {draftPlayers.map((p, idx) => (
                    <div
                      key={`${p.playerName}-${idx}`}
                      className="ns-panel"
                      style={{ padding: 12, borderColor: 'rgba(148,163,184,0.25)' }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 0.6fr', gap: 10 }}>
                        <label style={{ color: '#94a3b8', fontSize: 12 }}>
                          Profile
                          <select
                            className="ns-input"
                            value={p.playerProfileId || ''}
                            onChange={(e) => {
                              const v = e.target.value || null;
                              setDraftPlayers((prev) => prev.map((x, i) => (i === idx ? { ...x, playerProfileId: v } : x)));
                            }}
                            style={{ width: '100%', marginTop: 6 }}
                          >
                            <option value="">Unclaimed (name only)</option>
                            {profiles.map((prof) => (
                              <option key={prof.user_id} value={prof.user_id}>
                                {prof.display_name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label style={{ color: '#94a3b8', fontSize: 12 }}>
                          Faction
                          <input
                            className="ns-input"
                            value={p.faction}
                            onChange={(e) => {
                              const v = e.target.value;
                              setDraftPlayers((prev) => prev.map((x, i) => (i === idx ? { ...x, faction: v } : x)));
                            }}
                            style={{ width: '100%', marginTop: 6 }}
                          />
                        </label>
                        <label style={{ color: '#94a3b8', fontSize: 12 }}>
                          VP
                          <input
                            className="ns-input"
                            type="number"
                            value={p.points}
                            onChange={(e) => {
                              const v = Number(e.target.value || 0);
                              setDraftPlayers((prev) => prev.map((x, i) => (i === idx ? { ...x, points: v } : x)));
                            }}
                            style={{ width: '100%', marginTop: 6 }}
                          />
                        </label>
                      </div>
                      <div style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>
                        Snapshot: {p.playerName}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                <button
                  className="ns-button ns-button--ghost"
                  onClick={() => {
                    localStorage.removeItem(DRAFT_STORAGE_KEY);
                    toast.info('Cleared local draft');
                  }}
                >
                  Clear draft
                </button>
                <button
                  className="ns-button ns-button--primary"
                  disabled={!isReadyToSaveGame || isSavingGame}
                  onClick={saveGameToHistory}
                >
                  {isSavingGame ? 'Saving…' : 'Save to history'}
                </button>
              </div>
            </>
          )}

          {renderPanel(
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ color: '#e5e7eb', fontWeight: 700 }}>Your recent games</div>
                <button
                  className="ns-button ns-button--ghost"
                  disabled={isLoadingHistory}
                  onClick={loadHistory}
                >
                  Refresh
                </button>
              </div>

              {isLoadingHistory ? (
                <div style={{ marginTop: 10, color: '#94a3b8' }}>Loading…</div>
              ) : historySessions.length === 0 ? (
                <div style={{ marginTop: 10, color: '#64748b' }}>No saved games yet.</div>
              ) : (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {historySessions.map((s: any) => {
                    const results = Array.isArray(s.tt_game_results) ? s.tt_game_results : [];
                    const playedAt = s.played_at;
                    const duration = typeof s.duration_minutes === 'number' ? `${s.duration_minutes}m` : '—';
                    const winners = results.filter((r: any) => r.is_winner).map((r: any) => r.player_name).join(', ');
                    return (
                      <div key={s.id} className="ns-panel" style={{ padding: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                          <div style={{ color: '#e5e7eb', fontWeight: 700 }}>{playedAt}</div>
                          <div style={{ color: '#94a3b8', fontSize: 12 }}>{duration}{s.room_code ? ` • ${s.room_code}` : ''}</div>
                        </div>
                        <div style={{ marginTop: 6, color: '#94a3b8', fontSize: 12 }}>
                          Winner: {winners || '—'}
                        </div>
                        <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
                          {results
                            .slice()
                            .sort((a: any, b: any) => (b.points || 0) - (a.points || 0))
                            .map((r: any) => (
                              <div key={`${s.id}-${r.player_profile_id}`} style={{
                                background: 'rgba(17, 24, 39, 0.55)',
                                border: '1px solid rgba(148, 163, 184, 0.18)',
                                borderRadius: 8,
                                padding: '8px 10px',
                              }}>
                                <div style={{ color: '#e5e7eb', fontWeight: 600, fontSize: 13 }}>
                                  {r.player_name}{r.is_winner ? ' 👑' : ''}
                                </div>
                                <div style={{ color: '#94a3b8', fontSize: 12 }}>{r.faction}</div>
                                <div style={{ color: '#fbbf24', fontWeight: 700 }}>{r.points} VP</div>
                              </div>
                            ))}
                        </div>
                        {s.notes ? (
                          <div style={{ marginTop: 10, color: '#64748b', fontSize: 12, whiteSpace: 'pre-wrap' }}>{s.notes}</div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
