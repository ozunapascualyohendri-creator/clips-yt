import { getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const PUSH = "__push__";

// 🔔 v36: el worker lee a qué teléfonos mandar el aviso (GET) y borra los que ya no sirven (POST {borrar: endpoint}).
export async function GET(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const { data } = await sb.from("clip_jobs").select("label").eq("video_id", PUSH).limit(10);
  const subs = (data || [])
    .map((f) => {
      try {
        return JSON.parse(f.label || "");
      } catch {
        return null;
      }
    })
    .filter(Boolean);
  return json({ subs });
}

export async function POST(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { borrar?: string };
  if (!b.borrar) return json({ error: "Falta borrar" }, 400);
  const { data } = await sb.from("clip_jobs").select("id,label").eq("video_id", PUSH).limit(50);
  const ids = (data || []).filter((f) => (f.label || "").includes(JSON.stringify(b.borrar).slice(1, -1))).map((f) => f.id);
  if (ids.length) await sb.from("clip_jobs").delete().in("id", ids);
  return json({ ok: true, borrados: ids.length });
}
