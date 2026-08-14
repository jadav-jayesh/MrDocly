import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getUsers, USERS_PAGE_SIZE } from "@/lib/data/users";
import { UsersTable } from "./UsersTable";
import { Pager } from "@/components/ui/Pager";

export const metadata: Metadata = { title: "Doctor Management — MrDocly Admin" };
export const dynamic = "force-dynamic";

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string; page?: string }>;
}) {
  const admin = await requireAdmin();
  const { filter = "all", q = "", page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);
  const { users, total } = await getUsers(filter, page, q);
  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div>
        <h1 className="font-semibold text-[1.375rem] text-ink">Doctor Management</h1>
        <p className="text-[13.5px] text-ink-muted">
          Every login identity on the platform. Verify or reject a doctor&apos;s application and
          activate or deactivate any account — deactivating ends every session they currently
          hold, immediately.
        </p>
      </div>
      <UsersTable users={users} currentUserId={admin.id} q={q} />
      <Pager page={page} totalPages={totalPages} basePath="/admin/users" searchParams={{ filter, q }} />
    </div>
  );
}
