import { useState, useRef, useCallback } from "react";

export function useAudioPlayback() {
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const playBase64 = useCallback((base64: string, onEnded?: () => void) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audioUrl = `data:audio/mp3;base64,${base64}`;
    const audio = new Audio(audioUrl);
    audioRef.current = audio;

    setIsPlaying(true);

    audio.onended = () => {
      setIsPlaying(false);
      if (onEnded) onEnded();
    };

    audio.play().catch((err) => {
      console.error("Playback failed", err);
      setIsPlaying(false);
    });
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsPlaying(false);
    }
  }, []);

  return { isPlaying, playBase64, stop };
}
