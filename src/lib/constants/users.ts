// Kept out of src/lib/data/users.ts — that module is server-only; this is
// consumed by the client-side filter <select> in UsersTable.
export const USER_FILTERS = [
  { value: "all", label: "All users (default)" },
  { value: "pending", label: "Pending verification" },
  { value: "verified", label: "Verified doctors" },
  { value: "rejected", label: "Rejected doctors" },
  { value: "admin", label: "Admins" },
] as const;
