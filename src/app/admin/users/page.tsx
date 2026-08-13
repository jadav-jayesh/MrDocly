import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getUsers } from "@/lib/data/users";
import { UsersTable } from "./UsersTable";

export const metadata: Metadata = { title: "User Management — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const admin = await requireAdmin();
  const { filter = "all" } = await searchParams;
  const users = await getUsers(filter);

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">User Management</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every login identity on the platform. Verify or reject a doctor&apos;s application and
          activate or deactivate any account — deactivating ends every session they currently
          hold, immediately.
        </p>
      </div>
      <UsersTable users={users} currentUserId={admin.id} />
    </div>
  );
}
