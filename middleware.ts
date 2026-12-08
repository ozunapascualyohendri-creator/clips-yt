import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

// Mantiene viva la sesión de Supabase (si está configurado).
// Página PRIVADA: solo entra quien tenga la llave de la dueña.
const LLAVE_HASH = "af1ed4da995198eca86680d76ecee7c1eb58d8eb16d919a7cfb8328a008b5fc9";
async function sha(s: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function middleware(request: NextRequest) {
  const p = request.nextUrl.pathname;
  const llaveUrl = request.nextUrl.searchParams.get("llave");
  if (llaveUrl && (await sha(llaveUrl.trim())) === LLAVE_HASH) {
    const dest = request.nextUrl.clone();
    dest.searchParams.delete("llave");
    if (dest.pathname === "/privado") dest.pathname = "/";
    const r = NextResponse.redirect(dest);
    r.cookies.set("cyt_llave", llaveUrl.trim(), { httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: 60 * 60 * 24 * 400 });
    return r;
  }
  const ck = request.cookies.get("cyt_llave")?.value || "";
  const dentro = ck !== "" && (await sha(ck)) === LLAVE_HASH;
  if (!dentro) {
    if (p.startsWith("/api/")) return new NextResponse(JSON.stringify({ error: "Página privada" }), { status: 401, headers: { "content-type": "application/json" } });
    if (p !== "/privado") {
      const d = request.nextUrl.clone();
      d.pathname = "/privado";
      d.search = llaveUrl ? "?mal=1" : "";
      return NextResponse.rewrite(d);
    }
    return NextResponse.next();
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list: { name: string; value: string; options: CookieOptions }[]) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ["/((?!api/worker/|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)"],
};
