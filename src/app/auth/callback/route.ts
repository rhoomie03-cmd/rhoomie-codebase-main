import { NextResponse, type NextRequest } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

// Google sign-in returns here with a one-time ?code=. We swap it for a
// login session (stored in cookies) and send the person on.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (code) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/roommates`);
  }
  return NextResponse.redirect(`${origin}/login?error=google`);
}
