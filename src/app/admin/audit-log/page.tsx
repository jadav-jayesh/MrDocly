import { redirect } from "next/navigation";

/**
 * The audit log is a record type on the oversight page now (see AuditPanel).
 * Kept as a redirect: it was a nav entry for months, the Overview's activity
 * card linked to it, and both are the kind of URL that ends up bookmarked.
 */
export default function AuditLogRedirect() {
  redirect("/admin/oversight?type=audit");
}
