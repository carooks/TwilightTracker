import { useState, useEffect, useRef } from 'react';

/**
 * Custom hook to manage game timing logic
 * Handles:
 * - Total game elapsed time
 * - Current turn timer
 * - Automatic UI updates every second
 */
export function useGameTimer(
  gameStartTime: number | null,
  currentTurnStartTime: number | null,
  isGameActive: boolean
) {
  const [currentTime, setCurrentTime] = useState(Date.now());
  const intervalRef = useRef<number | null>(null);

  // Update current time every second for live timer display
  useEffect(() => {
    if (isGameActive) {
      intervalRef.current = window.setInterval(() => {
        setCurrentTime(Date.now());
      }, 1000);

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      };
    }
  }, [isGameActive]);

  // Calculate total game elapsed time
  const totalGameTimeMs = gameStartTime && isGameActive
    ? currentTime - gameStartTime
    : 0;

  // Calculate current turn elapsed time
  const currentTurnTimeMs = currentTurnStartTime
    ? currentTime - currentTurnStartTime
    : 0;

  return {
    totalGameTimeMs,
    currentTurnTimeMs,
    currentTime,
  };
}

/**
 * Format milliseconds to hh:mm:ss
 */
export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return `${hours.toString().padStart(2, '0')}:${minutes
    .toString()
    .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}
