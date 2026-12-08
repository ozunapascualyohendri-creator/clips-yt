import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Estado de la cortadora de MP4 para el panel de la página (la página es privada: solo la dueña llega aquí).
export async function GET() {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const [lat, fila, cortando] = await Promise.all([
    sb.from("clip_jobs").select("updated_at").eq("video_id", "__latido__").maybeSingle(),
    sb.from("clip_jobs").select("label").eq("status", "pending").limit(200),
    sb.from("clip_jobs").select("label,error,updated_at").eq("status", "processing").order("updated_at", { ascending: false }).limit(1),
  ]);
  const ult = lat.data?.updated_at ? new Date(lat.data.updated_at).getTime() : 0;
  const hace = ult ? Math.round((Date.now() - ult) / 1000) : null;
  const pend = fila.data || [];
  const aMano = pend.filter((r) => /^§[^§]*;p=1§/.test(r.label || "")).length;
  const c = cortando.data?.[0];
  const m = c ? /^(\d{1,3})\|(.*)$/.exec(c.error || "") : null;
  return json({
    prendida: hace !== null && hace < 180,
    hace,
    fila: pend.length,
    aMano,
    automaticos: pend.length - aMano,
    cortando: c
      ? { nombre: (c.label || "").replace(/^§[^§]*§\s*/, "") || "Clip", pct: m ? Math.min(99, Number(m[1])) : 1, paso: m ? m[2] : "Empezando…" }
      : null,
  });
}
