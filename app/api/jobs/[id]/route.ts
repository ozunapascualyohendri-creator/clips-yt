import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const sb = getAdmin();
  if (!sb) return json({ error: "La descarga MP4 no está activada todavía." }, 503);
  if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "ID inválido" }, 400);
  const { data, error } = await sb.from("clip_jobs").select("*").eq("id", id).maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!data) return json({ error: "No existe" }, 404);
  // Si se quedó pegado procesando más de 3 min, lo devolvemos a la cola
  if (data.status === "processing" && data.video_id !== "__flow__" && Date.now() - new Date(data.updated_at).getTime() > 3 * 60e3) {
    await sb.from("clip_jobs").update({ status: "pending", updated_at: new Date().toISOString() }).eq("id", id);
    data.status = "pending";
  }
  return json(data);
}
