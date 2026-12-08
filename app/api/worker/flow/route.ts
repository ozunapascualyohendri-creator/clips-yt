import { getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const leer = (label: string | null) => {
  const m = /^§flow=([A-Za-z0-9_-]+)§\s*(.*)$/.exec(label || "");
  if (!m) return { spec: null, nombre: label || "" };
  try {
    return { spec: JSON.parse(Buffer.from(m[1], "base64url").toString("utf8")), nombre: m[2] };
  } catch {
    return { spec: null, nombre: m[2] };
  }
};

// Para Muse (con el token del worker): ver los pedidos de Google Flow pendientes / en proceso
export async function GET(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const { data, error } = await sb
    .from("clip_jobs")
    .select("id,status,label,error,created_at,updated_at,end_sec")
    .eq("video_id", "__flow__")
    .in("status", ["pending", "processing"])
    .order("created_at", { ascending: true })
    .limit(20);
  if (error) return json({ error: error.message }, 500);
  return json({ pedidos: (data || []).map((r) => ({ id: r.id, status: r.status, paso: r.error, seg: r.end_sec, creado: r.created_at, actualizado: r.updated_at, ...leer(r.label) })) });
}

// Marcar: {id, accion: "tomar" | "paso" | "fallo", texto?, pct?}. Para entregar el MP4 se usan
// /api/worker/upload-url y /api/worker/complete como con los demás videos.
export async function POST(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { id?: string; accion?: string; texto?: string; pct?: number };
  if (!b.id || !/^[0-9a-f-]{36}$/i.test(b.id)) return json({ error: "ID inválido" }, 400);
  const now = new Date().toISOString();
  const pct = Math.max(1, Math.min(99, Math.round(Number(b.pct) || 10)));
  const texto = String(b.texto || "").slice(0, 70);
  let patch: Record<string, string>;
  if (b.accion === "tomar") patch = { status: "processing", error: `${pct}|${texto || "🎬 Generando en Google Flow…"}`, updated_at: now };
  else if (b.accion === "paso") patch = { status: "processing", error: `${pct}|${texto || "🎬 Generando en Google Flow…"}`, updated_at: now };
  else if (b.accion === "fallo") patch = { status: "error", error: (texto || "Muse no pudo hacerlo en Flow. Pídelo otra vez.").slice(0, 300), updated_at: now };
  else return json({ error: "accion debe ser tomar, paso o fallo" }, 400);
  const { data, error } = await sb.from("clip_jobs").update(patch).eq("id", b.id).eq("video_id", "__flow__").select("id,status,error").maybeSingle();
  if (error) return json({ error: error.message }, 500);
  if (!data) return json({ error: "No existe ese pedido de Flow" }, 404);
  return json({ ok: true, pedido: data });
}
