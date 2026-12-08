import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Cancela todos los MP4 en la fila o cortándose (la página es privada: solo la dueña llega aquí).
export async function POST() {
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const { data, error } = await sb
    .from("clip_jobs")
    .update({ status: "error", error: "Cancelado: borraste todos los clips.", updated_at: new Date().toISOString() })
    .in("status", ["pending", "processing"])
    .select("id");
  if (error) return json({ error: error.message }, 500);
  return json({ ok: true, cancelados: data?.length || 0 });
}
