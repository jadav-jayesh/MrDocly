import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/guards";
import { getUsers, getUserTabCounts, USERS_PAGE_SIZE } from "@/lib/data/users";
import { resolveUserFilter, resolveUserTab } from "@/lib/constants/users";
import { UsersTable } from "./UsersTable";
import { UserRoleTabs } from "@/components/admin/UserRoleTabs";
import { InviteAdminDialog } from "@/components/admin/InviteAdminDialog";
import { Pager } from "@/components/ui/Pager";

export const metadata: Metadata = { title: "User Management — MrDocly Admin" };
export const dynamic = "force-dynamic";

const COPY = {
  doctor:
    "Every doctor on the platform. Verify or reject an application, and activate or deactivate an account — deactivating ends every session they currently hold, immediately.",
  admin:
    "Everyone with admin console access. Deactivating an admin ends every session they currently hold, immediately.",
} as const;

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{ role?: string; filter?: string; q?: string; page?: string }>;
}) {
  const admin = await requireAdmin();
  const { role, filter: filterParam, q = "", page: pageParam } = await searchParams;
  const tab = resolveUserTab(role);
  const filter = resolveUserFilter(tab, filterParam);
  const page = Math.max(1, Number(pageParam) || 1);

  const [{ users, total }, counts] = await Promise.all([
    getUsers(tab, filter, page, q),
    getUserTabCounts(q),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / USERS_PAGE_SIZE));

  return (
    <div className="mx-auto max-w-8xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-semibold text-[1.375rem] text-ink">User Management</h1>
          <p className="text-[13.5px] text-ink-muted">{COPY[tab]}</p>
        </div>
        {/* Only on the tab it belongs to — inviting an admin from the doctors
            list was the kind of adjacency the tabs exist to remove. */}
        {tab === "admin" ? <InviteAdminDialog /> : null}
      </div>

      <UserRoleTabs tab={tab} q={q} counts={counts} />

      <UsersTable users={users} currentUserId={admin.id} tab={tab} filter={filter} q={q} />
      <Pager
        page={page}
        totalPages={totalPages}
        basePath="/admin/users"
        searchParams={{ role: tab, filter, q }}
      />
    </div>
  );
}
