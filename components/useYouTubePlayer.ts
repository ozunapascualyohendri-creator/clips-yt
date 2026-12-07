"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Tipos mínimos del YouTube IFrame Player API */
type YTPlayer = {
  cueVideoById(o: { videoId: string; startSeconds?: number }): void;
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getVideoData(): { title?: string; video_id?: string };
  destroy(): void;
};
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement | string, opts: unknown) => YTPlayer; PlayerState: Record<string, number> };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
function loadApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    document.head.appendChild(s);
  });
  return apiPromise;
}

export type Segment = { start: number; end: number; loop: boolean; key: string };

export function useYouTubePlayer(videoId: string | null, startAt = 0) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const loadedIdRef = useRef<string | null>(null);
  const segRef = useRef<Segment | null>(null);
  const [ready, setReady] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [title, setTitle] = useState<string>("");
  const [playing, setPlaying] = useState(false);
  const [segment, setSegmentState] = useState<Segment | null>(null);

  const setSegment = (s: Segment | null) => {
    segRef.current = s;
    setSegmentState(s);
  };

  // Crear el player la primera vez que hay video
  useEffect(() => {
    if (!videoId || playerRef.current || !hostRef.current) return;
    let cancelled = false;
    loadApi().then(() => {
      if (cancelled || !hostRef.current || !window.YT) return;
      const el = document.createElement("div");
      hostRef.current.innerHTML = "";
      hostRef.current.appendChild(el);
      loadedIdRef.current = videoId;
      playerRef.current = new window.YT.Player(el, {
        width: "100%",
        height: "100%",
        videoId,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, start: Math.floor(startAt) },
        events: {
          onReady: () => {
            setReady(true);
            const p = playerRef.current!;
            setDuration(p.getDuration() || 0);
            setTitle(p.getVideoData()?.title || "");
          },
          onStateChange: (e: { data: number }) => {
            const p = playerRef.current;
            if (!p) return;
            setPlaying(e.data === 1);
            const d = p.getDuration();
            if (d) setDuration(d);
            const t = p.getVideoData()?.title;
            if (t) setTitle(t);
          },
        },
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoId]);

  // Cambiar de video sin recrear el player
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !ready || !videoId || loadedIdRef.current === videoId) return;
    loadedIdRef.current = videoId;
    setSegment(null);
    setTitle("");
    setDuration(0);
    p.cueVideoById({ videoId, startSeconds: Math.floor(startAt) });
  }, [videoId, ready, startAt]);

  // Reloj: actualiza el tiempo y controla el clip que se está reproduciendo.
  useEffect(() => {
    const iv = setInterval(() => {
      const p = playerRef.current;
      if (!p || typeof p.getCurrentTime !== "function") return;
      const t = p.getCurrentTime() || 0;
      setTime(t);
      const seg = segRef.current;
      if (!seg) return;
      // Si la usuaria movió la barra fuera del clip, dejamos de controlarlo.
      if (t < seg.start - 1.5 || t > seg.end + 1.5) {
        setSegment(null);
        return;
      }
      if (t >= seg.end - 0.05) {
        if (seg.loop) p.seekTo(seg.start, true);
        else {
          p.pauseVideo();
          setSegment(null);
        }
      }
    }, 150);
    return () => clearInterval(iv);
  }, []);

  useEffect(() => () => playerRef.current?.destroy(), []);

  const playSegment = useCallback((start: number, end: number, loop: boolean, key: string) => {
    const p = playerRef.current;
    if (!p) return;
    setSegment({ start, end, loop, key });
    p.seekTo(start, true);
    p.playVideo();
  }, []);

  const stopSegment = useCallback(() => {
    playerRef.current?.pauseVideo();
    setSegment(null);
  }, []);

  const setLoop = useCallback((loop: boolean) => {
    if (segRef.current) setSegment({ ...segRef.current, loop });
  }, []);

  const seek = useCallback((s: number) => playerRef.current?.seekTo(Math.max(0, s), true), []);
  const getTime = useCallback(() => playerRef.current?.getCurrentTime() || 0, []);
  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p) return;
    if (p.getPlayerState() === 1) p.pauseVideo();
    else p.playVideo();
  }, []);

  return { hostRef, ready, time, duration, title, playing, segment, playSegment, stopSegment, setLoop, seek, getTime, togglePlay };
}
