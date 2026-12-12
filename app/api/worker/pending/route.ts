import { BUCKET, getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const LATIDO = "__latido__";
const FLOW = "__flow__";

export async function GET(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const now = new Date().toISOString();

  // Latido: deja anotado que la cortadora está prendida (máximo 1 vez por minuto)
  const { data: lat } = await sb
    .from("clip_jobs")
    .update({ updated_at: now })
    .eq("video_id", LATIDO)
    .lt("updated_at", new Date(Date.now() - 60e3).toISOString())
    .select("id");
  if (!lat || lat.length === 0) {
    const { count } = await sb.from("clip_jobs").select("id", { count: "exact", head: true }).eq("video_id", LATIDO);
    if (!count) await sb.from("clip_jobs").insert({ video_id: LATIDO, start_sec: 0, end_sec: 0, status: "done", label: null, user_id: null });
  }

  // Rescatar trabajos pegados (> 3 min procesando)
  await sb
    .from("clip_jobs")
    .update({ status: "pending", updated_at: now })
    .eq("status", "processing")
    .neq("video_id", FLOW) // los de Google Flow los hace Muse a mano: pueden tardar más
    .lt("updated_at", new Date(Date.now() - 3 * 60e3).toISOString());

  // Pedidos viejos (más de 2 horas sin empezar) se vencen para que no tapen la fila
  await sb
    .from("clip_jobs")
    .update({ status: "error", error: "Se venció en la fila: pídelo otra vez", updated_at: now })
    .in("status", ["pending"])
    .neq("video_id", FLOW)
    .lt("created_at", new Date(Date.now() - 2 * 3600e3).toISOString());
  // Los de Google Flow se vencen a las 24 h sin empezar
  await sb
    .from("clip_jobs")
    .update({ status: "error", error: "Muse no lo pudo hacer en Flow a tiempo: pídelo otra vez", updated_at: now })
    .eq("status", "pending")
    .eq("video_id", FLOW)
    .lt("created_at", new Date(Date.now() - 24 * 3600e3).toISOString());

  const { data: rows, error } = await sb
    .from("clip_jobs")
    .select("*")
    .eq("status", "pending")
    .neq("video_id", FLOW) // la cortadora no toca los pedidos de Google Flow
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) return json({ error: error.message }, 500);
  // Primero los que pediste a mano (p=1), después el clip más corto, y entre iguales el más viejo
  // Los videos con IA van de últimos: nunca tapan los clips normales
  const prio = (r: { label?: string | null; video_id?: string }) =>
    r.video_id === "__ia__" ? 2 : /^§[^§]*;p=1§/.test(r.label || "") ? 0 : 1;
  const cola = (rows || []).slice().sort((a, b) => {
    if (prio(a) !== prio(b)) return prio(a) - prio(b);
    const da = Number(a.end_sec) - Number(a.start_sec), db = Number(b.end_sec) - Number(b.start_sec);
    return Math.round(da / 30) - Math.round(db / 30) || (a.created_at < b.created_at ? -1 : 1);
  }).slice(0, 1);

  const claimed = [];
  for (const r of cola) {
    const { data: ok } = await sb
      .from("clip_jobs")
      .update({ status: "processing", updated_at: now })
      .eq("id", r.id)
      .eq("status", "pending")
      .select()
      .maybeSingle();
    if (ok) claimed.push(ok);
  }

  // Limpieza: borrar MP4 de más de 2 días (el plan gratis tiene 1 GB)
  if (Math.random() < 0.05) {
    const old = new Date(Date.now() - 48 * 3600e3).toISOString();
    const { data: viejos } = await sb.from("clip_jobs").select("id").eq("status", "done").not("video_id", "in", '("__latido__","__control__","__push__")').lt("updated_at", old).limit(100);
    if (viejos && viejos.length) {
      await sb.storage.from(BUCKET).remove(viejos.map((x) => `${x.id}.mp4`));
      await sb
        .from("clip_jobs")
        .update({ status: "error", error: "Vencido: pídelo otra vez", file_url: null, updated_at: now })
        .in("id", viejos.map((x) => x.id));
    }
  }
  return json({ jobs: claimed });
}
