import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// 🎬 Google Flow (gratis, con la cuenta de Google del dueño): la página deja el pedido en la fila y
// Muse lo hace en Flow desde su navegador, luego pega el MP4. Solo el dueño (lo protege el middleware).
// Va en clip_jobs con video_id "__flow__"; la cortadora NO lo toca.
export async function POST(req: Request) {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  let b: { shots?: string[]; seg?: number; aspect?: string; personajes?: string; dialogo?: string; idea?: string; nombre?: string };
  try {
    b = await req.json();
  } catch {
    return json({ error: "Datos inválidos" }, 400);
  }
  const shots = (Array.isArray(b.shots) ? b.shots : []).map((x) => String(x || "").trim().slice(0, 1200)).filter(Boolean).slice(0, 8);
  if (!shots.length) return json({ error: "Faltan las tomas. Escribe tu idea primero." }, 400);
  const seg = Math.max(8, Math.min(60, Number(b.seg) || 15));
  const spec = {
    shots,
    seg,
    aspect: b.aspect === "16:9" ? "16:9" : "9:16",
    personajes: String(b.personajes || "").slice(0, 1500),
    dialogo: String(b.dialogo || "").slice(0, 1500),
    idea: String(b.idea || "").slice(0, 2000),
  };
  const { count } = await sb.from("clip_jobs").select("id", { count: "exact", head: true }).eq("status", "pending").eq("video_id", "__flow__");
  if ((count || 0) >= 5) return json({ error: "Ya hay 5 pedidos de Flow en la fila. Espera que Muse los haga." }, 429);
  const enc = Buffer.from(JSON.stringify(spec), "utf8").toString("base64url");
  const label = `§flow=${enc}§ ${String(b.nombre || "Video Flow").slice(0, 60)}`;
  const { data, error } = await sb
    .from("clip_jobs")
    .insert({ video_id: "__flow__", start_sec: 0, end_sec: seg, label, user_id: null, error: "0|⏳ Esperando a Muse…" })
    .select()
    .single();
  if (error) return json({ error: error.message }, 500);
  return json(data);
}
