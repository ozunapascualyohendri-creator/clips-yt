import { getAdmin, json } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
const MAX_LEN = 180;

export async function POST(req: Request) {
  const sb = getAdmin();
  if (!sb) return json({ error: "La descarga MP4 no está activada todavía." }, 503);
  let body: { video_id?: string; start_sec?: number; end_sec?: number; label?: string; subs?: string; vertical?: boolean; q?: number; sil?: boolean; prio?: boolean; audio?: boolean; cara?: boolean; gancho?: string; gTexto?: boolean; voz?: boolean; marca?: string; parte?: number };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Datos inválidos" }, 400);
  }
  const v = String(body.video_id || "");
  const s = Math.max(0, Number(body.start_sec));
  const e = Number(body.end_sec);
  if (!/^[\w-]{11}$/.test(v) || !isFinite(s) || !isFinite(e) || e <= s) return json({ error: "Clip inválido" }, 400);
  if ([1, 2].includes(Number(body.parte)) && e - s < 20) return json({ error: "Para partir en Parte 1 y Parte 2 el pedazo tiene que durar 20 segundos o más." }, 400);
  if (e - s > MAX_LEN) return json({ error: `El clip puede durar máximo ${MAX_LEN / 60} minutos.` }, 400);
  const start = Math.round(s * 10) / 10;
  const end = Math.round(e * 10) / 10;
  // Opciones (subtítulos virales / vertical) viajan al worker dentro del label: "§subs=amarillo;v=1§ nombre"
  const subs = ["amarillo", "verde", "rojo", "caja"].includes(String(body.subs)) ? String(body.subs) : "";
  const q = [480, 720].includes(Number(body.q)) ? Number(body.q) : 720;
  // Editor IA: el texto del gancho va en base64url para que ; y § no rompan las opciones
  const gtxt = String(body.gancho || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const g = gtxt && (body.gTexto || body.voz) ? Buffer.from(gtxt, "utf8").toString("base64url") : "";
  const ia =
    (body.audio ? ";a=1" : "") +
    (body.cara && body.vertical ? ";c=1" : "") +
    (g ? `;g=${g};gt=${body.gTexto ? 1 : 0};vz=${body.voz ? 1 : 0}` : "") +
    // v36: plantilla de marca (f = Farándula RD, c = Chisme RD; solo vertical) y Parte 1 / Parte 2
    (body.vertical && ["f", "c"].includes(String(body.marca)) ? `;m=${body.marca}` : "") +
    ([1, 2].includes(Number(body.parte)) ? `;pt=${Number(body.parte)}` : "");
  const opts =
    subs || body.vertical || q !== 720 || body.sil || body.prio || ia
      ? `§subs=${subs};v=${body.vertical ? 1 : 0};q=${q};s=${body.sil ? 1 : 0}${ia}${body.prio ? ";p=1" : ""}§ `
      : "";
  const label = (opts + (body.label || "").slice(0, 100)).trim() || null;

  // Reusar uno igual que ya esté listo o en camino (últimas 24h)
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const { data: same } = await sb
    .from("clip_jobs")
    .select("*")
    .eq("video_id", v)
    .eq("start_sec", start)
    .eq("end_sec", end)
    .filter("label", label === null ? "is" : "eq", label === null ? null : label)
    .in("status", ["pending", "processing", "done"])
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1);
  if (same && same[0]) return json(same[0]);

  // Freno anti-abuso
  const { count } = await sb.from("clip_jobs").select("id", { count: "exact", head: true }).eq("status", "pending");
  if ((count || 0) > 80) return json({ error: "Hay mucha cola ahora mismo. Intenta en un ratito." }, 429);

  const { data, error } = await sb
    .from("clip_jobs")
    .insert({ video_id: v, start_sec: start, end_sec: end, label, user_id: null })
    .select()
    .single();
  if (error) return json({ error: error.message }, 500);
  return json(data);
}
