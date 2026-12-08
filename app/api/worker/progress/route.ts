import { getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// El worker avisa en qué paso va (se guarda en "error" mientras está procesando)
export async function POST(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { id?: string; step?: string };
  if (!b.id || !/^[0-9a-f-]{36}$/i.test(b.id)) return json({ error: "ID inválido" }, 400);
  await sb
    .from("clip_jobs")
    .update({ error: (b.step || "").slice(0, 80), updated_at: new Date().toISOString() })
    .eq("id", b.id)
    .eq("status", "processing");
  // v35: latido también mientras corta (antes solo latía entre pedidos y el panel decía "apagada" en clips largos)
  await sb
    .from("clip_jobs")
    .update({ updated_at: new Date().toISOString() })
    .eq("video_id", "__latido__")
    .lt("updated_at", new Date(Date.now() - 30e3).toISOString());
  return json({ ok: true });
}
