import { redirect } from "next/navigation";

/**
 * Consultation history is a view of the appointments page now (see
 * ConsultationsPanel). Kept as a redirect for the same reason as
 * /dashboard/reviews — old links should land somewhere real.
 */
export default function ConsultationsRedirect() {
  redirect("/dashboard/patients?type=consultations");
}
