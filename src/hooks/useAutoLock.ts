import { useEffect, useRef, useState, useCallback } from 'react';

export function useAutoLock(
  onLock: () => void,
  timeoutMinutes: number = 5,
  enabled: boolean = true
) {
  const [secondsRemaining, setSecondsRemaining] = useState(timeoutMinutes * 60);
  const timerRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const targetTimeRef = useRef<number>(Date.now() + timeoutMinutes * 60 * 1000);

  const resetTimer = useCallback(() => {
    if (!enabled || timeoutMinutes <= 0) return;
    targetTimeRef.current = Date.now() + timeoutMinutes * 60 * 1000;
    setSecondsRemaining(timeoutMinutes * 60);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      onLock();
    }, timeoutMinutes * 60 * 1000);
  }, [onLock, timeoutMinutes, enabled]);

  useEffect(() => {
    if (!enabled || timeoutMinutes <= 0) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (intervalRef.current) window.clearInterval(intervalRef.current);
      return;
    }

    resetTimer();

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    const handleActivity = () => {
      resetTimer();
    };

    events.forEach(e => window.addEventListener(e, handleActivity, { passive: true }));

    // Heartbeat ticker for remaining time display
    intervalRef.current = window.setInterval(() => {
      const diff = Math.max(0, Math.round((targetTimeRef.current - Date.now()) / 1000));
      setSecondsRemaining(diff);
    }, 1000);

    return () => {
      events.forEach(e => window.removeEventListener(e, handleActivity));
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
  }, [resetTimer, enabled, timeoutMinutes]);

  return { resetTimer, secondsRemaining };
}

