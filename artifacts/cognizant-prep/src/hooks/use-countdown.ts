import { useState, useEffect, useRef, useCallback } from "react";

export function useCountdown(initialSeconds: number) {
  const [secondsRemaining, setSecondsRemaining] = useState(initialSeconds);
  const [isActive, setIsActive] = useState(false);
  const timerRef = useRef<number | null>(null);
  const onCompleteRef = useRef<(() => void) | null>(null);

  const start = useCallback((onComplete?: () => void) => {
    setSecondsRemaining(initialSeconds);
    setIsActive(true);
    if (onComplete) onCompleteRef.current = onComplete;
  }, [initialSeconds]);

  const stop = useCallback(() => {
    setIsActive(false);
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    stop();
    setSecondsRemaining(initialSeconds);
  }, [stop, initialSeconds]);

  useEffect(() => {
    if (isActive && secondsRemaining > 0) {
      timerRef.current = window.setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            stop();
            if (onCompleteRef.current) {
              onCompleteRef.current();
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (!isActive && timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current !== null) clearInterval(timerRef.current);
    };
  }, [isActive, secondsRemaining, stop]);

  return { secondsRemaining, isActive, start, stop, reset };
}
