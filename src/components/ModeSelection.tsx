import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playSfx, unlockAudio } from '../lib/sfx';
import { SoundToggle } from './game/SoundToggle';

export interface ResumeInfo {
  round: number;
  playerCount: number;
}

interface ModeSelectionProps {
  onSelectMode: (mode: 'solo' | 'host' | 'join' | 'metrics') => void;
  resumeInfo?: ResumeInfo | null;
  onResume?: () => void;
  onDiscardResume?: () => void;
  onOpenLogin?: () => void;
  signedInLabel?: string | null;
}

interface MenuItem {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

const INTRO_SEEN_KEY = 'tt-intro-seen';

const FLYBY = [
  { color: 'red', top: '18%', dur: 34, delay: -6, scale: 0.55, flip: false },
  { color: 'blue', top: '64%', dur: 22, delay: -15, scale: 0.9, flip: true },
  { color: 'yellow', top: '38%', dur: 46, delay: -30, scale: 0.35, flip: false },
];

/** Title screen: animated logo, "press start", then a game-style main menu. */
export function ModeSelection({
  onSelectMode,
  resumeInfo,
  onResume,
  onDiscardResume,
  onOpenLogin,
  signedInLabel,
}: ModeSelectionProps) {
  const [started, setStarted] = useState(() => {
    try {
      return sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [focus, setFocus] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  const items: MenuItem[] = useMemo(() => {
    const list: MenuItem[] = [];
    if (resumeInfo && onResume) {
      list.push({
        id: 'continue',
        label: 'Continue',
        hint: `Round ${resumeInfo.round} · ${resumeInfo.playerCount} players`,
        run: onResume,
      });
    }
    list.push(
      { id: 'solo', label: 'New Game', hint: 'Track a game on this device', run: () => onSelectMode('solo') },
      { id: 'host', label: 'Host Game', hint: 'Open a room, players join by QR code', run: () => onSelectMode('host') },
      { id: 'join', label: 'Join Game', hint: 'Enter a room code from the host', run: () => onSelectMode('join') },
      { id: 'metrics', label: 'War Records', hint: 'Past games, stats and rivalries', run: () => onSelectMode('metrics') }
    );
    if (onOpenLogin) {
      list.push({
        id: 'account',
        label: signedInLabel ? 'Account' : 'Sign In',
        hint: signedInLabel ? `Signed in as ${signedInLabel}` : 'Save games and claim your history',
        run: onOpenLogin,
      });
    }
    return list;
  }, [resumeInfo, onResume, onSelectMode, onOpenLogin, signedInLabel]);

  const startedRef = useRef(started);
  const start = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    unlockAudio();
    playSfx('start');
    setStarted(true);
    try {
      sessionStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {
      /* ignore */
    }
  }, []);

  const choose = useCallback(
    (index: number) => {
      const item = items[index];
      if (!item) return;
      playSfx(item.id === 'account' ? 'click' : 'confirm');
      item.run();
    },
    [items]
  );

  // Keyboard: any key starts; arrows move the cursor, Enter picks.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (!started) {
        if (['Enter', ' ', 'Escape'].includes(e.key) || e.key.length === 1) {
          e.preventDefault();
          start();
        }
        return;
      }
      if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        setFocus((f) => (f + 1) % items.length);
        playSfx('hover');
      } else if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        setFocus((f) => (f - 1 + items.length) % items.length);
        playSfx('hover');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [started, start, items.length]);

  useEffect(() => {
    if (focus >= items.length) setFocus(0);
  }, [focus, items.length]);

  useEffect(() => {
    if (!started) return;
    const btn = listRef.current?.querySelectorAll<HTMLButtonElement>('.title-menu__item')[focus];
    if (btn && document.activeElement !== btn && !document.querySelector('[role="dialog"]')) btn.focus({ preventScroll: true });
  }, [focus, started]);

  return (
    <div
      className={`title-screen${started ? ' title-screen--menu' : ''}`}
      role="main"
      aria-label="Title screen"
      onPointerDown={!started ? start : undefined}
    >
      <div className="title-screen__flyby" aria-hidden="true">
        {FLYBY.map((f, i) => (
          <img
            key={i}
            src={`/sprites/flagship-${f.color}.webp`}
            alt=""
            className="title-flyby"
            style={{
              top: f.top,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.delay}s`,
              width: `${Math.round(f.scale * 340)}px`,
              filter: `blur(${f.scale < 0.5 ? 1 : 0}px) drop-shadow(0 0 12px rgba(0,0,0,.6))`,
              opacity: 0.35 + f.scale * 0.6,
            }}
          />
        ))}
        <img src="/sprites/warsun-black.webp" alt="" className="title-warsun" />
      </div>

      <header className="title-logo">
        <div className="title-logo__over">A Twilight Imperium Companion</div>
        <h1 className="title-logo__main" data-text="NIGHTFALL">NIGHTFALL</h1>
        <div className="title-logo__sub">
          <span className="title-logo__rule" />
          SOVEREIGNS
          <span className="title-logo__rule" />
        </div>
      </header>

      {!started ? (
        <button type="button" className="title-press" onClick={start} autoFocus>
          <span className="title-press__desktop">Press Start</span>
          <span className="title-press__touch">Tap to Begin</span>
        </button>
      ) : (
        <nav className="title-menu" aria-label="Main menu" ref={listRef}>
          {items.map((item, i) => (
            <div key={item.id} className="title-menu__row" style={{ animationDelay: `${120 + i * 70}ms` }}>
              <button
                type="button"
                className={`title-menu__item${focus === i ? ' is-focused' : ''}${item.id === 'continue' ? ' is-continue' : ''}`}
                onMouseEnter={() => {
                  if (focus !== i) playSfx('hover');
                  setFocus(i);
                }}
                onFocus={() => setFocus(i)}
                onClick={() => choose(i)}
                data-sfx="none"
                data-menu={item.id}
                aria-label={item.label}
                aria-describedby={`menu-hint-${item.id}`}
              >
                <span className="title-menu__cursor" aria-hidden="true">▶</span>
                <span className="title-menu__label">{item.label}</span>
                <span className="title-menu__hint" id={`menu-hint-${item.id}`}>
                  {item.hint}
                </span>
              </button>
              {item.id === 'continue' && onDiscardResume && (
                <button
                  type="button"
                  className="title-menu__discard"
                  onClick={() => {
                    playSfx('back');
                    onDiscardResume();
                  }}
                  data-sfx="none"
                  title="Discard the saved game"
                >
                  Discard save
                </button>
              )}
            </div>
          ))}
        </nav>
      )}

      <footer className="title-footer">
        <span>Unofficial fan tracker · not affiliated with Fantasy Flight Games</span>
        <SoundToggle />
      </footer>
    </div>
  );
}
