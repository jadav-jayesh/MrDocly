"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { UserX, UserCheck, Eye, Users } from "lucide-react";
import Link from "next/link";
import type { User, Doctor } from "@prisma/client";
import { USER_FILTERS } from "@/lib/constants/users";
import { setUserActiveAction } from "@/lib/actions/users";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { DoctorActions } from "@/components/admin/DoctorActions";
import { ResetPasswordDialog } from "@/components/admin/ResetPasswordDialog";
import { Input } from "@/components/ui/Field";
import { Table, type TableColumn } from "@/components/ui/Table";

type UserRow = User & { doctor: Pick<Doctor, "id" | "specialty" | "verificationStatus"> | null };

export function UsersTable({
  users,
  currentUserId,
  q,
}: {
  users: UserRow[];
  currentUserId: string;
  q: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const filter = searchParams.get("filter") ?? "all";

  const onFilterChange = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("filter", value);
    router.push(`/admin/users?${params.toString()}`);
  };

  const onToggle = (user: UserRow) => {
    const nextActive = !user.active;
    startTransition(async () => {
      const result = await setUserActiveAction(user.id, nextActive);
      if (result.success) {
        push({ title: nextActive ? `Reactivated ${user.email}` : `Deactivated ${user.email}`, variant: "success" });
      } else {
        push({ title: "Couldn't update user", description: result.error, variant: "error" });
      }
    });
  };

  const columns: TableColumn<UserRow>[] = [
    {
      key: "user",
      header: "User",
      render: (user) => (
        <>
          <p className="font-medium text-ink">
            {user.name}
            {user.id === currentUserId ? <span className="ml-1.5 text-[11px] font-semibold text-brand">(you)</span> : null}
          </p>
          <p className="text-[12px] text-ink-muted">{user.email}</p>
        </>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (user) => <StatusBadge status={user.role} />,
    },
    {
      key: "specialty",
      header: "Specialty",
      hideBelow: "md",
      cellClassName: "text-ink-soft",
      render: (user) => user.doctor?.specialty ?? "—",
    },
    {
      key: "verification",
      header: "Verification",
      render: (user) => (user.doctor ? <StatusBadge status={user.doctor.verificationStatus} /> : "—"),
    },
    {
      key: "account",
      header: "Account",
      render: (user) => <StatusBadge status={user.active ? "active" : "inactive"} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (user) => {
        const isSelf = user.id === currentUserId;
        return (
          <div className="flex items-center justify-end gap-1.5">
            {user.doctor?.verificationStatus === "pending" ? (
              <DoctorActions doctorId={user.doctor.id} doctorName={user.name} />
            ) : null}
            {user.doctor ? (
              <Button asChild size="sm" variant="ghost">
                <Link href={`/admin/doctors/${user.doctor.id}`} aria-label="View doctor details">
                  <Eye className="size-3.5" aria-hidden />
                </Link>
              </Button>
            ) : null}
            {!isSelf ? <ResetPasswordDialog userId={user.id} userName={user.name} /> : null}
            <Button
              size="sm"
              variant={user.active ? "danger" : "secondary"}
              disabled={isPending || isSelf}
              onClick={() => onToggle(user)}
              title={isSelf ? "You can't deactivate your own account" : undefined}
            >
              {user.active ? (
                <>
                  <UserX className="size-3.5" aria-hidden />
                  Deactivate
                </>
              ) : (
                <>
                  <UserCheck className="size-3.5" aria-hidden />
                  Activate
                </>
              )}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <p className="text-[13.5px] text-ink-muted">{users.length} user(s)</p>
        <div className="flex flex-wrap items-center gap-2.5">
          <form method="get" action="/admin/users">
            <input type="hidden" name="filter" value={filter} />
            <Input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search by name or email…"
              aria-label="Search users"
              className="w-auto"
            />
          </form>
          <Select
            value={filter}
            onChange={(e) => onFilterChange(e.target.value)}
            className="w-auto"
            aria-label="Filter users"
          >
            {USER_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <Table
        columns={columns}
        rows={users}
        rowKey={(u) => u.id}
        emptyMessage="No users match this filter."
        emptyIcon={Users}
        bare
      />
    </div>
  );
}
