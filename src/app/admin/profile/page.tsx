import { redirect } from "next/navigation";

/**
 * The admin's own account is a tab on Settings now (see AdminAccountPanel).
 * Kept as a redirect: the header account block pointed here for months, so
 * this URL is in browser history and bookmarks.
 */
export default function AdminProfileRedirect() {
  redirect("/admin/settings?tab=account");
}
