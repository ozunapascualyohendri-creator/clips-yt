import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { hasSupabase } from "@/lib/supabase/config";

// Aquí llega el usuario al tocar el link mágico del correo.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (hasSupabase && code) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(`${origin}/?auth_error=1`);
  }
  return NextResponse.redirect(`${origin}/`);
}
