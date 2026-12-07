import { buildAutoClips, fetchWatchPage, parseChapters, parseHeatmap, parseMeta } from "@/lib/autoclips";
import { json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const v = q.get("v") || "";
  if (!/^[\w-]{11}$/.test(v)) return json({ error: "Video inválido" }, 400);
  const len = Math.max(5, Math.min(180, Number(q.get("len")) || 30));
  const n = Math.max(1, Math.min(2000, Number(q.get("n")) || 5));
  const durHint = Number(q.get("dur")) || 0;

  let heat: ReturnType<typeof parseHeatmap> = [];
  let chapters: ReturnType<typeof parseChapters> = [];
  let meta = { duration: 0, title: "" };
  let source = "youtube";
  try {
    const html = await fetchWatchPage(v);
    heat = parseHeatmap(html);
    chapters = parseChapters(html);
    meta = parseMeta(html);
  } catch {
    source = "sin-datos";
  }
  const duration = meta.duration || durHint;
  const clips = buildAutoClips({ duration, len, n, heat, chapters });
  return json({
    video_id: v,
    title: meta.title || null,
    duration,
    has_heatmap: heat.length > 5,
    chapters: chapters.length,
    source,
    clips,
  });
}
