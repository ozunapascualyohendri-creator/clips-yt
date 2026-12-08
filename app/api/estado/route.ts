import { getAdmin, json } from "@/lib/supabase/admin";
import { leerControl, LATIDO } from "@/lib/control";

export const dynamic = "force-dynamic";

// Estado de la cortadora de MP4 para el panel de la página (la página es privada: solo la dueña llega aquí).
export async function GET() {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const [lat, fila, cortando, ctl] = await Promise.all([
    sb.from("clip_jobs").select("updated_at").eq("video_id", LATIDO).maybeSingle(),
    sb.from("clip_jobs").select("label").eq("status", "pending").neq("video_id", "__flow__").limit(200),
    sb.from("clip_jobs").select("label,error,updated_at").eq("status", "processing").neq("video_id", "__flow__").order("updated_at", { ascending: false }).limit(1),
    leerControl(sb),
  ]);
  const c = cortando.data?.[0];
  // La señal más nueva entre el latido y el clip que se está cortando
  const ult = Math.max(
    lat.data?.updated_at ? new Date(lat.data.updated_at).getTime() : 0,
    c?.updated_at ? new Date(c.updated_at).getTime() : 0,
  );
  const hace = ult ? Math.max(0, Math.round((Date.now() - ult) / 1000)) : null;
  const prendida = hace !== null && hace < 150;
  const pend = fila.data || [];
  const aMano = pend.filter((r) => /^§[^§]*;p=1§/.test(r.label || "")).length;
  const m = c ? /^(\d{1,3})\|(.*)$/.exec(c.error || "") : null;
  // Un clip "cortándose" sin señal hace rato está pegado: no se muestra como si avanzara
  const pegado = !!c && Date.now() - new Date(c.updated_at).getTime() > 150e3;
  return json({
    prendida,
    hace,
    fila: pend.length,
    aMano,
    automaticos: pend.length - aMano,
    cortando:
      c && !pegado
        ? { nombre: (c.label || "").replace(/^§[^§]*§\s*/, "") || "Clip", pct: m ? Math.min(99, Number(m[1])) : 1, paso: m ? m[2] : "Empezando…" }
        : null,
    pegado,
    control: ctl && ctl.accion
      ? { accion: ctl.accion, estado: ctl.estado, msg: ctl.msg, hace: Math.round((Date.now() - ctl.actualizado) / 1000) }
      : null,
  });
}
