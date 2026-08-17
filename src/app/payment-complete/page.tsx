import type { Metadata } from "next";
import Image from "next/image";
import { CheckCircle2 } from "lucide-react";

export const metadata: Metadata = { title: "Payment received — MrDocly" };

/**
 * PhonePe redirects the patient's browser here after checkout (the
 * `merchantUrls.redirectUrl` set in createPhonePeOrder). It's intentionally a
 * plain, auth-free confirmation page: the *authoritative* payment status comes
 * from the PhonePe webhook + the polling sweep, and the booking confirmation is
 * delivered back on WhatsApp — this page just reassures the patient and points
 * them back to the chat, so the redirect never dead-ends on a 404.
 */
export default function PaymentCompletePage() {
  const whatsapp = "https://wa.me/917574064208";
  return (
    <main className="flex min-h-dvh items-center justify-center bg-bg px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={160} height={42} priority />
        </div>

        <div className="card p-8 shadow-[var(--edge-light),var(--shadow-soft)]">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-success-soft text-success">
            <CheckCircle2 className="size-7" aria-hidden />
          </span>
          <h1 className="mt-4 font-semibold text-[1.25rem] text-ink">Payment received</h1>
          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            Thanks! We&rsquo;re confirming your payment now. Head back to WhatsApp &mdash; your
            booking confirmation will arrive there in a moment. You can safely close this tab.
          </p>
          <a
            href={whatsapp}
            className="mt-6 inline-flex items-center justify-center rounded-full bg-success px-6 py-2.5 text-[14px] font-semibold text-white transition hover:opacity-90"
          >
            Back to WhatsApp
          </a>
        </div>
      </div>
    </main>
  );
}
