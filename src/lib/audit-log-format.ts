type AuditEventLike = {
  action: string;
  resourceType: string;
  metadata: string | null;
};

function parseMetadata(raw: string | null): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/**
 * One human sentence per audit row, for the dashboard's recent-activity
 * list and the full /admin/audit-log table. Pure formatting — no DB call —
 * so it's safe to import from either a Server Component or (later) a
 * client-side table.
 */
/**
 * Covers actions logged by both apps against this shared AuditLog table —
 * this one (login, doctor.verify, doctor.reject, user.activate,
 * user.deactivate) and the doctor panel's (register, consultation.start,
 * consultation.complete, appointment.cancel, queue.present, queue.skip,
 * profile.update) — so /admin/audit-log reads as one coherent timeline
 * instead of half-formatted rows the moment a doctor-panel action shows up.
 */
export function describeAuditEvent(event: AuditEventLike): string {
  const meta = parseMetadata(event.metadata);
  const name = typeof meta.doctorName === "string" ? meta.doctorName : null;
  const email = typeof meta.userEmail === "string" ? meta.userEmail : null;

  switch (event.action) {
    case "login":
      return "Logged in";
    case "register":
      return "Registered a doctor account";
    case "doctor.verify":
      return name ? `Verified ${name}` : "Verified a doctor";
    case "doctor.reject":
      return name ? `Rejected ${name}` : "Rejected a doctor";
    case "user.activate":
      return email ? `Reactivated ${email}` : "Reactivated a user";
    case "user.deactivate":
      return email ? `Deactivated ${email}` : "Deactivated a user";
    case "payout.create":
      return "Created a payout";
    case "payout.paid":
      return "Recorded a payout as paid";
    case "payout.failed":
      return "Marked a payout as failed";
    case "payout_account.update":
      return "Updated their payout account";
    case "payout_account.verify":
      return "Verified a doctor's payout account";
    case "payout_account.reject":
      return "Rejected a doctor's payout account";
    case "user.email_change":
      return name ? `Changed ${name}'s login email` : "Changed a login email";
    case "user.add_doctor":
      return name ? `Added ${name} as a verified doctor` : "Added a doctor";
    case "user.invite_admin":
      return email ? `Created an admin account for ${email}` : "Created an admin account";
    case "consultation.start":
      return "Started a consultation";
    case "consultation.complete":
      return "Completed a consultation";
    case "appointment.cancel":
      return "Cancelled an appointment";
    case "queue.present":
      return "Presented a patient from the queue";
    case "queue.skip":
      return "Skipped a patient in the queue";
    case "profile.update":
      return "Updated their profile";
    default: {
      const [group, verb] = event.action.split(".");
      return verb ? `${verb} — ${group}` : event.action;
    }
  }
}
