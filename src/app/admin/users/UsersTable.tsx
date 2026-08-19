"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";
import { UserX, UserCheck, Users } from "lucide-react";
import Link from "next/link";
import type { User, Doctor } from "@prisma/client";
import { USER_FILTERS, type UserTab } from "@/lib/constants/users";
import { setUserActiveAction } from "@/lib/actions/users";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { StatusBadge } from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { DoctorActions } from "@/components/admin/DoctorActions";
import { ResetPasswordDialog } from "@/components/admin/ResetPasswordDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DebouncedSearchInput } from "@/components/ui/DebouncedSearchInput";
import { Table, type TableColumn } from "@/components/ui/Table";
import { InitialsAvatar } from "@/components/dashboard/AccountBadge";

type UserRow = User & {
  doctor: Pick<Doctor, "id" | "specialty" | "verificationStatus" | "photoUrl"> | null;
};

export function UsersTable({
  users,
  currentUserId,
  tab,
  filter,
  q,
}: {
  users: UserRow[];
  currentUserId: string;
  tab: UserTab;
  filter: string;
  q: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const { push } = useToast();

  const isDoctorTab = tab === "doctor";

  const onFilterChange = (value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set("filter", value);
    // A filter change is a new result set — page 2 of the old one means
    // nothing here.
    params.delete("page");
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

  // No Role column: the tab already says which population this is.
  const columns: TableColumn<UserRow>[] = [
    {
      key: "user",
      header: "User",
      // Nothing wraps anywhere in this table any more. Wrapping is what lets
      // a narrow viewport squeeze a column instead of overflowing, and the
      // squeeze is the thing being fixed: every column is rendered at every
      // width now, and the table scrolls sideways inside its own
      // `overflow-x-auto` when they don't all fit.
      //
      // Not pinned with `sticky`, though it's tempting: a pinned first column
      // keeps taking pointer events over whatever scrolls beneath it, and a
      // Reject button parked under it can't be tapped at all.
      headerClassName: "whitespace-nowrap",
      cellClassName: "whitespace-nowrap",
      render: (user) => (
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Photo when the doctor has uploaded one, initials when they
              haven't — never a generic silhouette, which tells an admin
              scanning the list nothing and looks identical on every row.
              Admins have no Doctor record and so never have a photo. */}
          {user.doctor?.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- locally-uploaded file under public/
            <img
              src={user.doctor.photoUrl}
              alt=""
              className="size-8 shrink-0 rounded-full object-cover sm:size-9"
              style={{ boxShadow: "var(--edge-light)" }}
            />
          ) : (
            <InitialsAvatar name={user.name} className="size-8 sm:size-9" />
          )}
          <div>
            <p className="font-medium text-ink">
              {/* The name is the row's own link to the doctor — the whole row
                  can't be one (it holds buttons), and hunting for a 32px eye
                  icon at the far right was the only way in before. Admins
                  have no detail page, so theirs stays plain text. */}
              {user.doctor ? (
                <Link href={`/admin/doctors/${user.doctor.id}`} className="hover:text-brand hover:underline">
                  {user.name}
                </Link>
              ) : (
                user.name
              )}
              {user.id === currentUserId ? <span className="ml-1.5 text-[11px] font-semibold text-brand">(you)</span> : null}
            </p>
            {/* The email stays at every width now. It's the only field that
                tells two accounts with the same name apart, and it was the
                first thing dropped on the screens where that matters most. */}
            <p className="text-[12px] text-ink-muted">{user.email}</p>
          </div>
        </div>
      ),
    },
    ...(isDoctorTab
      ? ([
          {
            key: "specialty",
            header: "Specialty",
            headerClassName: "whitespace-nowrap",
            cellClassName: "whitespace-nowrap text-ink-soft",
            render: (user) => user.doctor?.specialty ?? "—",
          },
          {
            key: "verification",
            header: "Verification",
            render: (user) => (user.doctor ? <StatusBadge status={user.doctor.verificationStatus} /> : "—"),
          },
        ] satisfies TableColumn<UserRow>[])
      : []),
    {
      key: "account",
      header: "Account",
      render: (user) => <StatusBadge status={user.active ? "active" : "inactive"} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      // Shrink-to-fit. A table's auto layout was handing this column a share
      // of the free space rather than just what its icons need — 449px of a
      // 1440 screen, and twice the User column on a phone, which squeezed
      // names onto three lines. `w-px` + nowrap is the standard way to say
      // "as narrow as your content"; the space goes back to User.
      headerClassName: "w-px whitespace-nowrap",
      cellClassName: "w-px whitespace-nowrap",
      // Icon-only, ghost by default. A filled red Deactivate on every single
      // row made destruction the loudest thing on the page, on rows where
      // nothing was wrong; the colour now lives on hover, and the one real
      // decision (verify/reject a pending application) is the only thing that
      // still arrives as a labelled button.
      render: (user) => {
        const isSelf = user.id === currentUserId;
        return (
          <div className="flex items-center justify-end gap-1">
            {user.doctor?.verificationStatus === "pending" ? (
              <DoctorActions doctorId={user.doctor.id} doctorName={user.name} />
            ) : null}
            {/* No "View" icon: the name in the first cell is the link now,
                and two controls to the same page in one row is one too many
                in a column this tight. */}
            {!isSelf ? <ResetPasswordDialog userId={user.id} userName={user.name} /> : null}
            {isSelf ? (
              <Button
                size="sm"
                variant="ghost"
                className="size-8 px-0 sm:size-9"
                disabled
                aria-label="Deactivate account"
                title="You can't deactivate your own account"
              >
                <UserX className="size-4" aria-hidden />
              </Button>
            ) : user.active ? (
              // Confirmed, not one click: deactivating signs the account out
              // everywhere the moment it lands, and an icon has no label to
              // slow the hand down on the way there.
              <ConfirmDialog
                trigger={
                  <Button
                    size="sm"
                    variant="ghost"
                    className="size-8 px-0 text-ink-muted hover:bg-danger-soft hover:text-danger sm:size-9"
                    disabled={isPending}
                    aria-label={`Deactivate ${user.name}`}
                    title="Deactivate"
                  >
                    <UserX className="size-4" aria-hidden />
                  </Button>
                }
                title={`Deactivate ${user.name}?`}
                description="Every session they currently hold ends immediately, and they won't be able to sign in until reactivated."
                confirmLabel="Deactivate"
                confirmVariant="danger"
                onConfirm={() => onToggle(user)}
              />
            ) : (
              <Button
                size="sm"
                variant="ghost"
                className="size-8 px-0 sm:size-9"
                disabled={isPending}
                onClick={() => onToggle(user)}
                aria-label={`Reactivate ${user.name}`}
                title="Reactivate"
              >
                <UserCheck className="size-4" aria-hidden />
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border px-5 py-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {/* Live: with search-as-you-type the row count changes while focus
            stays in the input, so it has to be announced rather than just
            silently redrawn. */}
        <p className="text-[13.5px] text-ink-muted" aria-live="polite">
          {users.length} {isDoctorTab ? "doctor(s)" : "admin(s)"}
        </p>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          {/* No hidden role/filter inputs any more — the debounced input
              carries the whole existing query string through, so the tab and
              verification filter survive typing on their own. */}
          <DebouncedSearchInput
            value={q}
            placeholder="Search by name or email…"
            label={isDoctorTab ? "Search doctors" : "Search admins"}
          />
          {/* Verification is a doctor-only idea — the select doesn't follow to
              the admins tab. */}
          {isDoctorTab ? (
            <Select
              value={filter}
              onChange={(e) => onFilterChange(e.target.value)}
              className="w-full sm:w-auto"
              aria-label="Filter doctors by verification"
            >
              {USER_FILTERS.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </Select>
          ) : null}
        </div>
      </div>
      <Table
        columns={columns}
        rows={users}
        rowKey={(u) => u.id}
        emptyMessage={isDoctorTab ? "No doctors match this filter." : "No admins match this search."}
        emptyIcon={Users}
        bare
      />
    </div>
  );
}
