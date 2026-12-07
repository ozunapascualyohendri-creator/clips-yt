import { BUCKET, getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const now = new Date().toISOString();

  // Rescatar trabajos pegados (> 10 min procesando)
  await sb
    .from("clip_jobs")
    .update({ status: "pending", updated_at: now })
    .eq("status", "processing")
    .lt("updated_at", new Date(Date.now() - 10 * 60e3).toISOString());

  const { data: rows, error } = await sb
    .from("clip_jobs")
    .select("*")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(2);
  if (error) return json({ error: error.message }, 500);

  const claimed = [];
  for (const r of rows || []) {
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
    const { data: viejos } = await sb.from("clip_jobs").select("id").eq("status", "done").lt("updated_at", old).limit(100);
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
