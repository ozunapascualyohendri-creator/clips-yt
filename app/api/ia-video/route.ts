import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// 🎬 Crear video con IA (gratis): pide al worker que encadene 3 tomas (15 s) o 6 tomas (30 s).
// Va en la misma fila de clip_jobs con video_id "__ia__" y siempre de último.
export async function POST(req: Request) {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  let b: { shots?: string[]; seg?: number; aspect?: string; neg?: string; nombre?: string };
  try {
    b = await req.json();
  } catch {
    return json({ error: "Datos inválidos" }, 400);
  }
  const seg = Number(b.seg) >= 30 ? 30 : 15;
  const n = seg === 30 ? 6 : 3;
  const shots = (Array.isArray(b.shots) ? b.shots : []).map((x) => String(x || "").trim().slice(0, 900)).filter(Boolean).slice(0, n);
  if (shots.length < 3) return json({ error: "Faltan las tomas. Escribe tu idea primero." }, 400);
  const spec = { shots, seg, aspect: b.aspect === "16:9" ? "16:9" : "9:16", neg: String(b.neg || "").slice(0, 300) };
  const enc = Buffer.from(JSON.stringify(spec), "utf8").toString("base64url");
  const label = `§ia=${enc}§ ${String(b.nombre || "Video IA").slice(0, 60)}`;
  const { count } = await sb.from("clip_jobs").select("id", { count: "exact", head: true }).eq("status", "pending").eq("video_id", "__ia__");
  if ((count || 0) >= 3) return json({ error: "Ya hay 3 videos IA en la fila. Espera que salgan." }, 429);
  const { data, error } = await sb
    .from("clip_jobs")
    .insert({ video_id: "__ia__", start_sec: 0, end_sec: seg, label, user_id: null })
    .select()
    .single();
  if (error) return json({ error: error.message }, 500);
  return json(data);
}
