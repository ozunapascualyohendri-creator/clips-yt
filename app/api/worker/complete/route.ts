import { getAdmin, json, publicFileUrl, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { id?: string; ok?: boolean; error?: string; caption?: { title?: string; desc?: string; post?: string; tags?: string } | null };
  if (!b.id || !/^[0-9a-f-]{36}$/i.test(b.id)) return json({ error: "ID inválido" }, 400);
  const patch = b.ok
    ? { status: "done", file_url: publicFileUrl(`${b.id}.mp4`), error: b.caption ? "CAP|" + JSON.stringify({ title: String(b.caption.title || "").slice(0, 120), desc: String(b.caption.desc || "").slice(0, 1000), post: String(b.caption.post || "").slice(0, 1200), tags: String(b.caption.tags || "").slice(0, 200) }) : null, updated_at: new Date().toISOString() }
    : { status: "error", error: (b.error || "Error desconocido").slice(0, 300), updated_at: new Date().toISOString() };
  const { data, error } = await sb.from("clip_jobs").update(patch).eq("id", b.id).select().maybeSingle();
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, job: data });
}
