import { useAudio } from '../../hooks/useAudio';

/** Small speaker button that mutes/unmutes every game sound. */
export function SoundToggle({ className = '' }: { className?: string }) {
  const audio = useAudio();
  return (
    <button
      type="button"
      className={`ns-button ns-button--ghost ns-button--icon ${className}`}
      onClick={() => {
        audio.toggleMute();
        if (audio.isMuted) audio.play('confirm', { volume: 0.6 });
      }}
      aria-pressed={!audio.isMuted}
      aria-label={audio.isMuted ? 'Turn sound on' : 'Turn sound off'}
      title={audio.isMuted ? 'Sound off' : 'Sound on'}
      data-sfx="none"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" stroke="none" />
        {audio.isMuted ? (
          <path d="M17 9l5 6M22 9l-5 6" />
        ) : (
          <>
            <path d="M16.5 8.5a5 5 0 0 1 0 7" />
            <path d="M19 6a8.5 8.5 0 0 1 0 12" />
          </>
        )}
      </svg>
    </button>
  );
}
