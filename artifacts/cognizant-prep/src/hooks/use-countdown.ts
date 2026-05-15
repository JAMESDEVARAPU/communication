import { useState, useRef, useCallback } from "react";

export function useCountdown(initialSeconds: number) {
  const [secondsRemaining, setSecondsRemaining] = useState(initialSeconds);
  const intervalRef = useRef<number | null>(null);
  const onCompleteRef = useRef<(() => void) | null>(null);

  const stop = useCallback(() => {
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    onCompleteRef.current = null;
  }, []);

  const start = useCallback(
    (onComplete?: () => void) => {
      if (intervalRef.current !== null) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setSecondsRemaining(initialSeconds);
      if (onComplete) onCompleteRef.current = onComplete;

      let remaining = initialSeconds;

      intervalRef.current = window.setInterval(() => {
        remaining -= 1;
        setSecondsRemaining(remaining);
        if (remaining <= 0) {
          clearInterval(intervalRef.current!);
          intervalRef.current = null;
          const cb = onCompleteRef.current;
          onCompleteRef.current = null;
          if (cb) cb();
        }
      }, 1000);
    },
    [initialSeconds]
  );

  const reset = useCallback(() => {
    stop();
    setSecondsRemaining(initialSeconds);
  }, [stop, initialSeconds]);

  return { secondsRemaining, start, stop, reset };
}
