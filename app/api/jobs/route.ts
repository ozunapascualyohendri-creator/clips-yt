import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const MAX_LEN = 180;

export async function POST(req: Request) {
  const sb = getAdmin();
  if (!sb) return json({ error: "La descarga MP4 no está activada todavía." }, 503);
  let body: { video_id?: string; start_sec?: number; end_sec?: number; label?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Datos inválidos" }, 400);
  }
  const v = String(body.video_id || "");
  const s = Math.max(0, Number(body.start_sec));
  const e = Number(body.end_sec);
  if (!/^[\w-]{11}$/.test(v) || !isFinite(s) || !isFinite(e) || e <= s) return json({ error: "Clip inválido" }, 400);
  if (e - s > MAX_LEN) return json({ error: `El clip puede durar máximo ${MAX_LEN / 60} minutos.` }, 400);
  const start = Math.round(s * 10) / 10;
  const end = Math.round(e * 10) / 10;

  // Reusar uno igual que ya esté listo o en camino (últimas 24h)
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const { data: same } = await sb
    .from("clip_jobs")
    .select("*")
    .eq("video_id", v)
    .eq("start_sec", start)
    .eq("end_sec", end)
    .in("status", ["pending", "processing", "done"])
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1);
  if (same && same[0]) return json(same[0]);

  // Freno anti-abuso
  const { count } = await sb.from("clip_jobs").select("id", { count: "exact", head: true }).eq("status", "pending");
  if ((count || 0) > 30) return json({ error: "Hay mucha cola ahora mismo. Intenta en un ratito." }, 429);

  const { data, error } = await sb
    .from("clip_jobs")
    .insert({ video_id: v, start_sec: start, end_sec: end, label: (body.label || "").slice(0, 120) || null, user_id: null })
    .select()
    .single();
  if (error) return json({ error: error.message }, 500);
  return json(data);
}
