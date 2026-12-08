// Pedidos de "Prender" / "Refrescar" la cortadora. Se guardan en una fila especial de clip_jobs
// (video_id "__control__", status "done" para que nunca entre en la fila de cortes).
//   label = "prender|<fecha ISO>" o "refrescar|<fecha ISO>"   (lo que pidió la dueña)
//   error = "esperando" | "haciendo" | "hecho|<mensaje>" | "fallo|<mensaje>"
import type { SupabaseClient } from "@supabase/supabase-js";

export const CONTROL = "__control__";
export const LATIDO = "__latido__";
export type Accion = "prender" | "refrescar";

export async function leerControl(sb: SupabaseClient) {
  const { data } = await sb.from("clip_jobs").select("id,label,error,updated_at").eq("video_id", CONTROL).maybeSingle();
  if (!data) return null;
  const [accion, cuando] = String(data.label || "").split("|");
  const [estado, ...resto] = String(data.error || "").split("|");
  return {
    id: data.id as string,
    accion: (accion === "refrescar" ? "refrescar" : accion === "prender" ? "prender" : null) as Accion | null,
    pedido: cuando ? new Date(cuando).getTime() : 0,
    estado: estado || "esperando",
    msg: resto.join("|"),
    actualizado: data.updated_at ? new Date(data.updated_at).getTime() : 0,
  };
}

export async function escribirControl(sb: SupabaseClient, patch: { label?: string; error?: string }) {
  const now = new Date().toISOString();
  const { data } = await sb.from("clip_jobs").update({ ...patch, updated_at: now }).eq("video_id", CONTROL).select("id");
  if (!data || data.length === 0) {
    await sb.from("clip_jobs").insert({ video_id: CONTROL, start_sec: 0, end_sec: 0, status: "done", user_id: null, label: patch.label ?? null, error: patch.error ?? null });
  }
}
