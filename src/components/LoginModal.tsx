import { useState } from 'react';
import type { AuthState } from '../hooks/useSupabaseAuth';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  auth: AuthState;
}

export function LoginModal({ isOpen, onClose, auth }: LoginModalProps) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [renameStatus, setRenameStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');

  if (!isOpen) return null;

  const configError = auth.configError;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('sending');
    setErrorMsg(null);
    const result = await auth.signInWithEmail(email);
    if (result.ok) {
      setStatus('sent');
    } else {
      setStatus('error');
      setErrorMsg(result.error ?? 'Sign-in failed.');
    }
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault();
    setRenameStatus('saving');
    const result = await auth.setDisplayName(displayName);
    if (result.ok) {
      setRenameStatus('saved');
      setDisplayName('');
    } else {
      setRenameStatus('error');
      setErrorMsg(result.error ?? 'Rename failed.');
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sign in"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(3, 8, 18, 0.85)',
        backdropFilter: 'blur(6px)',
        zIndex: 10050,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div
        className="ns-panel"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 460, width: '100%', padding: 26 }}
      >
        <div className="hud-label" style={{ marginBottom: 10 }}>
          // Commander Access
        </div>
        <div
          style={{
            fontFamily: 'var(--ns-font-mono)',
            fontSize: '1.05rem',
            color: 'var(--ns-accent-cyan)',
            textTransform: 'uppercase',
            letterSpacing: '0.14em',
            marginBottom: 6,
          }}
        >
          {auth.user ? 'Signed In' : 'Sign In'}
        </div>
        <div
          style={{
            fontSize: '0.85rem',
            color: 'var(--ns-text-muted)',
            marginBottom: 18,
            lineHeight: 1.5,
          }}
        >
          {auth.user
            ? 'Rename your commander callsign, or sign out.'
            : 'We\u2019ll email you a one-tap magic link. No password required.'}
        </div>

        {configError && (
          <div
            role="alert"
            style={{
              padding: 10,
              marginBottom: 14,
              background: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.5)',
              color: '#fca5a5',
              fontSize: '0.8rem',
            }}
          >
            {configError}
          </div>
        )}

        {!auth.user && (
          <form onSubmit={handleSubmit}>
            <label
              htmlFor="login-email"
              className="hud-label"
              style={{ display: 'block', marginBottom: 6 }}
            >
              Email
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={status === 'sending' || status === 'sent' || !!configError}
              placeholder="commander@example.com"
              style={{ width: '100%', marginBottom: 14 }}
            />
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="submit"
                className="ns-button ns-button--primary"
                disabled={status === 'sending' || status === 'sent' || !!configError}
              >
                {status === 'sending' ? 'Sending\u2026' : 'Send Magic Link'}
              </button>
              <button
                type="button"
                className="ns-button ns-button--ghost"
                onClick={onClose}
              >
                Close
              </button>
            </div>
            {status === 'sent' && (
              <div
                style={{
                  marginTop: 14,
                  padding: 10,
                  border: '1px solid rgba(34, 211, 238, 0.4)',
                  background: 'rgba(34, 211, 238, 0.08)',
                  color: 'var(--ns-accent-cyan)',
                  fontSize: '0.85rem',
                }}
              >
                Check <strong>{email}</strong> for a sign-in link. You can close
                this window.
              </div>
            )}
            {status === 'error' && errorMsg && (
              <div
                role="alert"
                style={{
                  marginTop: 14,
                  padding: 10,
                  border: '1px solid rgba(239, 68, 68, 0.5)',
                  background: 'rgba(239, 68, 68, 0.12)',
                  color: '#fca5a5',
                  fontSize: '0.85rem',
                }}
              >
                {errorMsg}
              </div>
            )}
          </form>
        )}

        {auth.user && (
          <>
            <div
              style={{
                padding: 12,
                marginBottom: 16,
                background: 'rgba(34, 211, 238, 0.06)',
                border: '1px solid rgba(34, 211, 238, 0.25)',
              }}
            >
              <div className="hud-label" style={{ marginBottom: 4 }}>
                // Callsign
              </div>
              <div
                style={{
                  fontFamily: 'var(--ns-font-mono)',
                  color: 'var(--ns-accent-cyan)',
                  letterSpacing: '0.1em',
                }}
              >
                {auth.profile?.display_name ?? auth.user.email}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ns-text-muted)', marginTop: 4 }}>
                {auth.user.email}
              </div>
            </div>

            <form onSubmit={handleRename} style={{ marginBottom: 18 }}>
              <label
                htmlFor="display-name"
                className="hud-label"
                style={{ display: 'block', marginBottom: 6 }}
              >
                New Callsign
              </label>
              <input
                id="display-name"
                type="text"
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={auth.profile?.display_name ?? ''}
                style={{ width: '100%', marginBottom: 10 }}
              />
              <button
                type="submit"
                className="ns-button ns-button--primary"
                disabled={renameStatus === 'saving' || !displayName.trim()}
              >
                {renameStatus === 'saving' ? 'Saving\u2026' : 'Update Callsign'}
              </button>
              {renameStatus === 'saved' && (
                <span
                  style={{
                    marginLeft: 10,
                    color: 'var(--ns-accent-cyan)',
                    fontSize: '0.8rem',
                  }}
                >
                  Saved.
                </span>
              )}
              {renameStatus === 'error' && errorMsg && (
                <span
                  style={{ marginLeft: 10, color: '#fca5a5', fontSize: '0.8rem' }}
                  role="alert"
                >
                  {errorMsg}
                </span>
              )}
            </form>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="ns-button ns-button--ghost"
                onClick={async () => {
                  await auth.signOut();
                  onClose();
                }}
              >
                Sign Out
              </button>
              <button
                type="button"
                className="ns-button ns-button--primary"
                onClick={onClose}
              >
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
