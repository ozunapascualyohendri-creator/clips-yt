import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
// 🔔 v36: guarda el permiso de avisos de este teléfono (Web Push). Página privada: solo el dueño llega aquí.
// Cada teléfono es una fila especial de clip_jobs (video_id "__push__", status "done", label = suscripción JSON).
const PUSH = "__push__";

type Sub = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

function valida(s: Sub | undefined) {
  return !!s && typeof s.endpoint === "string" && /^https:\/\//.test(s.endpoint) && s.endpoint.length < 1000 && !!s.keys?.p256dh && !!s.keys?.auth;
}

export async function POST(req: Request) {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { sub?: Sub; borrar?: boolean };
  if (!valida(b.sub)) return json({ error: "Permiso inválido" }, 400);
  const sub = { endpoint: b.sub!.endpoint, keys: { p256dh: String(b.sub!.keys!.p256dh), auth: String(b.sub!.keys!.auth) } };
  const { data: filas } = await sb.from("clip_jobs").select("id,label").eq("video_id", PUSH).limit(50);
  const igual = (filas || []).filter((f) => {
    try {
      return JSON.parse(f.label || "{}").endpoint === sub.endpoint;
    } catch {
      return false;
    }
  });
  if (b.borrar) {
    if (igual.length) await sb.from("clip_jobs").delete().in("id", igual.map((f) => f.id));
    return json({ ok: true, borrado: igual.length });
  }
  if (igual.length) return json({ ok: true, ya: true });
  if ((filas || []).length >= 10) return json({ error: "Ya hay 10 teléfonos con avisos." }, 429);
  const { error } = await sb.from("clip_jobs").insert({ video_id: PUSH, start_sec: 0, end_sec: 0, status: "done", user_id: null, label: JSON.stringify(sub), error: null });
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true });
}
