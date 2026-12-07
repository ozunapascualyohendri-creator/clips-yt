/** Extrae el ID de un link de YouTube (watch, youtu.be, m.youtube, shorts, embed, live, con parámetros extra). */
export function parseYouTubeId(input: string): string | null {
  const raw = (input || "").trim();
  if (!raw) return null;
  if (/^[\w-]{11}$/.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\.|^music\./, "");
  let id: string | null = null;
  if (host === "youtu.be") {
    id = url.pathname.split("/")[1] || null;
  } else if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    id = url.searchParams.get("v");
    if (!id) {
      const m = url.pathname.match(/^\/(shorts|embed|live|v|e)\/([\w-]{11})/);
      if (m) id = m[2];
    }
  }
  if (id && /^[\w-]{11}$/.test(id)) return id;
  return null;
}

/** Lee el tiempo de inicio de un link (?t=90, ?t=1m30s, &start=90). */
export function parseStartParam(input: string): number {
  try {
    const url = new URL(input.startsWith("http") ? input : `https://${input}`);
    const t = url.searchParams.get("t") || url.searchParams.get("start");
    if (!t) return 0;
    if (/^\d+$/.test(t)) return parseInt(t, 10);
    const m = t.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/);
    if (!m) return 0;
    return (+(m[1] || 0)) * 3600 + (+(m[2] || 0)) * 60 + (+(m[3] || 0));
  } catch {
    return 0;
  }
}

export function canonicalUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeShareLink(id: string, startSec: number) {
  return `https://youtu.be/${id}?t=${Math.floor(startSec)}`;
}

export function thumb(id: string) {
  return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
}

export function fmt(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

/** Convierte "1:23", "1:02:03" o "83" a segundos. */
export function parseTime(text: string): number | null {
  const t = text.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t);
  const parts = t.split(":").map((p) => p.trim());
  if (parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + parseFloat(p), 0);
}
