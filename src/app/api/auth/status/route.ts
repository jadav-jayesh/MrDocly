import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";

// Read-only, same-origin login probe for the marketing landing page so it can
// show "Go to Dashboard" instead of "Doctor Login" when a session already
// exists. Never cached — it must reflect the current cookie.
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ loggedIn: false }, { headers: { "Cache-Control": "no-store" } });
  }
  const path =
    user.role === "admin"
      ? "/admin"
      : user.verificationStatus === "verified"
        ? "/dashboard"
        : "/pending-verification";
  return NextResponse.json(
    { loggedIn: true, role: user.role, name: user.name, path },
    { headers: { "Cache-Control": "no-store" } },
  );
}
