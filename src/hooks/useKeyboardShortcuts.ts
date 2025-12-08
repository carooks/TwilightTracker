import { useEffect } from 'react';

interface KeyboardShortcutHandlers {
  onStartEndTurn?: () => void;
  onNextTab?: () => void;
  onPrevTab?: () => void;
  onNextRound?: () => void;
  onToggleMetrics?: () => void;
  onUndo?: () => void;
  onQuickRef?: () => void;
  onRulebook?: () => void;
}

export function useKeyboardShortcuts(handlers: KeyboardShortcutHandlers, enabled: boolean = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input/textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      // Space: Start/End Turn
      if (e.code === 'Space' && handlers.onStartEndTurn) {
        e.preventDefault();
        handlers.onStartEndTurn();
      }

      // Arrow Right / Tab: Next Tab
      if ((e.code === 'ArrowRight' || (e.code === 'Tab' && !e.shiftKey)) && handlers.onNextTab) {
        e.preventDefault();
        handlers.onNextTab();
      }

      // Arrow Left / Shift+Tab: Previous Tab
      if ((e.code === 'ArrowLeft' || (e.code === 'Tab' && e.shiftKey)) && handlers.onPrevTab) {
        e.preventDefault();
        handlers.onPrevTab();
      }

      // R: Next Round
      if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && handlers.onNextRound) {
        e.preventDefault();
        handlers.onNextRound();
      }

      // M: Toggle Metrics
      if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey && handlers.onToggleMetrics) {
        e.preventDefault();
        handlers.onToggleMetrics();
      }

      // Ctrl/Cmd + Z: Undo
      if (e.code === 'KeyZ' && (e.ctrlKey || e.metaKey) && handlers.onUndo) {
        e.preventDefault();
        handlers.onUndo();
      }

      // F1: Quick Reference
      if (e.code === 'F1' && handlers.onQuickRef) {
        e.preventDefault();
        handlers.onQuickRef();
      }

      // F2: Full Rulebook
      if (e.code === 'F2' && handlers.onRulebook) {
        e.preventDefault();
        handlers.onRulebook();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers, enabled]);
}
