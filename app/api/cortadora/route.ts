import { getAdmin, json } from "@/lib/supabase/admin";
import { escribirControl, leerControl } from "@/lib/control";

export const dynamic = "force-dynamic";

// Botones del panel: "Prender" y "Refrescar". La página es privada: solo la dueña llega aquí.
// La web no puede tocar la computadora directamente: deja el pedido anotado y el vigilante
// de la computadora (revisa cada ~10-20 s) lo hace.
export async function POST(req: Request) {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const b = (await req.json().catch(() => ({}))) as { accion?: string };
  const accion = b.accion === "refrescar" ? "refrescar" : b.accion === "prender" ? "prender" : null;
  if (!accion) return json({ error: "Acción inválida" }, 400);
  const c = await leerControl(sb);
  // Evita repetir: si ya hay uno esperando o en proceso hace menos de 2 min, se deja ese
  if (c && (c.estado === "esperando" || c.estado === "haciendo") && Date.now() - c.actualizado < 120e3) {
    return json({ ok: true, ya: true, accion: c.accion });
  }
  await escribirControl(sb, { label: `${accion}|${new Date().toISOString()}`, error: "esperando" });
  return json({ ok: true, accion });
}
