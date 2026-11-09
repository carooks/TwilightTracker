import { useEffect, useState, useCallback, useMemo } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabaseBrowser, supabaseBrowserConfigError } from '../lib/supabaseBrowser';

export interface AuthProfile {
  id: string;
  display_name: string;
}

export interface AuthState {
  loading: boolean;
  user: User | null;
  session: Session | null;
  profile: AuthProfile | null;
  configError: string | null;
  /** Send a magic-link sign-in email. Resolves once the email is queued. */
  signInWithEmail: (email: string) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  /** Set or update the caller's display name (used on the Compare view). */
  setDisplayName: (name: string) => Promise<{ ok: boolean; error?: string }>;
}

/**
 * Supabase auth hook using email magic links. Login is optional — the rest of
 * the app works fine when `user` is null.
 */
export function useSupabaseAuth(): AuthState {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AuthProfile | null>(null);

  const user = session?.user ?? null;
  const configError = supabaseBrowserConfigError;

  // Load initial session and subscribe to auth state changes.
  useEffect(() => {
    if (configError) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    supabaseBrowser.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      setSession(data.session ?? null);
      setLoading(false);
    }).catch((err) => {
      console.warn('[auth] getSession failed', err);
      if (!cancelled) setLoading(false);
    });

    const { data: sub } = supabaseBrowser.auth.onAuthStateChange((_event, next) => {
      setSession(next ?? null);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [configError]);

  // Load / auto-create the profile row whenever the user changes.
  useEffect(() => {
    if (configError) return;
    if (!user) {
      setProfile(null);
      return;
    }

    let cancelled = false;

    (async () => {
      const { data, error } = await supabaseBrowser
        .from('profiles')
        .select('id, display_name')
        .eq('id', user.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        console.warn('[auth] profile load failed', error);
        return;
      }

      if (data) {
        setProfile({ id: data.id, display_name: data.display_name });
        return;
      }

      // First sign-in — auto-create a profile using email local-part as the
      // initial display name. User can rename later.
      const fallback = (user.email?.split('@')[0] ?? 'Player').slice(0, 40);
      const { data: inserted, error: insertErr } = await supabaseBrowser
        .from('profiles')
        .insert({ id: user.id, display_name: fallback })
        .select('id, display_name')
        .single();

      if (cancelled) return;

      if (insertErr) {
        console.warn('[auth] profile create failed', insertErr);
        return;
      }
      setProfile({ id: inserted.id, display_name: inserted.display_name });
    })();

    return () => {
      cancelled = true;
    };
  }, [user, configError]);

  const signInWithEmail = useCallback(async (email: string) => {
    if (configError) return { ok: false, error: configError };
    const trimmed = email.trim();
    if (!trimmed) return { ok: false, error: 'Enter an email address.' };

    const { error } = await supabaseBrowser.auth.signInWithOtp({
      email: trimmed,
      options: {
        emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
      },
    });

    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, [configError]);

  const signOut = useCallback(async () => {
    if (configError) return;
    await supabaseBrowser.auth.signOut();
    setProfile(null);
  }, [configError]);

  const setDisplayName = useCallback(async (name: string) => {
    if (configError) return { ok: false, error: configError };
    if (!user) return { ok: false, error: 'Not signed in.' };
    const trimmed = name.trim().slice(0, 40);
    if (!trimmed) return { ok: false, error: 'Display name cannot be empty.' };

    const { data, error } = await supabaseBrowser
      .from('profiles')
      .update({ display_name: trimmed, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select('id, display_name')
      .single();

    if (error) return { ok: false, error: error.message };
    setProfile({ id: data.id, display_name: data.display_name });
    return { ok: true };
  }, [user, configError]);

  return useMemo(() => ({
    loading,
    user,
    session,
    profile,
    configError,
    signInWithEmail,
    signOut,
    setDisplayName,
  }), [loading, user, session, profile, configError, signInWithEmail, signOut, setDisplayName]);
}
