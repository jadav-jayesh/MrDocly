import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  const user = await getCurrentUser();

  // See src/app/api/auth/session-expired/route.ts — a stale cookie has to
  // be cleared here, not just redirected past, or proxy.ts's cookie-
  // presence check bounces the next /login visit straight back to `/`.
  if (!user) redirect("/api/auth/session-expired");
  if (user.role === "admin") redirect("/admin");
  if (user.verificationStatus === "verified") redirect("/dashboard");
  redirect("/pending-verification");
}
