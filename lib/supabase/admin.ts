import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/** Cliente con service_role (SOLO servidor). */
let admin: SupabaseClient | null = null;
export function getAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!admin) admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return admin;
}

export const BUCKET = "clips";

export function publicFileUrl(path: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return `${url}/storage/v1/object/public/${BUCKET}/${path}`;
}

export function workerAuthorized(req: Request) {
  const tok = process.env.WORKER_TOKEN;
  if (!tok) return false;
  const h = req.headers.get("authorization") || "";
  return h === `Bearer ${tok}`;
}

export const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
