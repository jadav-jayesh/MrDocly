import { redirect } from "next/navigation";

/**
 * Reviews are a tab on Profile now (see ReviewsPanel). The route stays as a
 * redirect rather than being deleted: it was in the sidebar for months, so it
 * is in bookmarks and in at least one dashboard card's link history.
 */
export default function ReviewsRedirect() {
  redirect("/dashboard/profile?tab=reviews");
}
