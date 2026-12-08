import { getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";
import { escribirControl, leerControl, LATIDO } from "@/lib/control";

export const dynamic = "force-dynamic";

// El vigilante de la computadora pregunta si hay que prender o refrescar la cortadora.
export async function GET(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const c = await leerControl(sb);
  if (!c || c.estado !== "esperando" || !c.accion) return json({ pedido: null });
  // Pedidos de más de 30 min ya no se hacen (la computadora estuvo apagada mucho rato; el vigilante la prende igual)
  if (Date.now() - c.pedido > 30 * 60e3) {
    await escribirControl(sb, { error: "fallo|Se venció: la computadora estuvo apagada. Ya se prendió sola." });
    return json({ pedido: null });
  }
  await escribirControl(sb, { error: "haciendo" });
  return json({ pedido: c.accion });
}

// Resultado: { ok, msg, requeue }  requeue = devolver a la fila el clip que se estaba cortando (se retoma donde iba)
export async function POST(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { ok?: boolean; msg?: string; requeue?: boolean; parcial?: boolean };
  const now = new Date().toISOString();
  if (b.requeue) {
    await sb.from("clip_jobs").update({ status: "pending", updated_at: now }).eq("status", "processing");
  }
  if (b.parcial) return json({ ok: true }); // solo devolver a la fila (antes de reiniciar)
  if (b.ok) await sb.from("clip_jobs").update({ updated_at: now }).eq("video_id", LATIDO);
  await escribirControl(sb, { error: `${b.ok ? "hecho" : "fallo"}|${String(b.msg || "").slice(0, 200)}` });
  return json({ ok: true });
}
