"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { UserX, UserCheck, Eye } from "lucide-react";
import Link from "next/link";
import type { User, Doctor } from "@prisma/client";
import { USER_FILTERS } from "@/lib/constants/users";
import { setUserActiveAction } from "@/lib/actions/users";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { DoctorActions } from "@/components/admin/DoctorActions";

type UserRow = User & { doctor: Pick<Doctor, "id" | "specialty" | "verificationStatus"> | null };

export function UsersTable({ users, currentUserId }: { users: UserRow[]; currentUserId: string }) {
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

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5">
        <p className="text-[13.5px] text-ink-muted">{users.length} user(s)</p>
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
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="bg-surface-sunken/60 text-[11px] uppercase tracking-wide text-ink-muted">
              <th scope="col" className="px-5 py-2.5 font-semibold">User</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Role</th>
              <th scope="col" className="hidden px-3 py-2.5 font-semibold md:table-cell">Specialty</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Verification</th>
              <th scope="col" className="px-3 py-2.5 font-semibold">Account</th>
              <th scope="col" className="px-5 py-2.5 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-[13.5px] text-ink-muted">
                  No users match this filter.
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isSelf = user.id === currentUserId;
                return (
                  <tr key={user.id} className="border-t border-border text-[13.5px] hover:bg-surface-sunken/50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-ink">
                        {user.name}
                        {isSelf ? <span className="ml-1.5 text-[11px] font-semibold text-brand">(you)</span> : null}
                      </p>
                      <p className="text-[12px] text-ink-muted">{user.email}</p>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={user.role} />
                    </td>
                    <td className="hidden px-3 py-3 text-ink-soft md:table-cell">
                      {user.doctor?.specialty ?? "—"}
                    </td>
                    <td className="px-3 py-3">
                      {user.doctor ? <StatusBadge status={user.doctor.verificationStatus} /> : "—"}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={user.active ? "active" : "inactive"} />
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {user.doctor?.verificationStatus === "pending" ? (
                          <DoctorActions doctorId={user.doctor.id} doctorName={user.name} />
                        ) : null}
                        {user.doctor ? (
                          <Link
                            href={`/admin/doctors/${user.doctor.id}`}
                            className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-muted hover:bg-surface-sunken hover:text-ink"
                            aria-label="View doctor details"
                          >
                            <Eye className="size-4" aria-hidden />
                          </Link>
                        ) : null}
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
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
