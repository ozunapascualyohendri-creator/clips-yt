import { BUCKET, getAdmin, json, workerAuthorized } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!workerAuthorized(req)) return json({ error: "No autorizado" }, 401);
  const sb = getAdmin();
  if (!sb) return json({ error: "Falta SUPABASE_SERVICE_ROLE_KEY" }, 503);
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "ID inválido" }, 400);
  const { data, error } = await sb.storage.from(BUCKET).createSignedUploadUrl(`${id}.mp4`, { upsert: true });
  if (error) return json({ error: error.message }, 500);
  return json({ signedUrl: data.signedUrl, token: data.token, path: data.path });
}
