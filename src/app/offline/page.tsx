import type { Metadata } from "next";
import Image from "next/image";
import { WifiOff } from "lucide-react";

export const metadata: Metadata = { title: "Offline — MrDocly" };

/**
 * The service worker's navigation fallback (public/sw.js).
 *
 * Deliberately static and empty of data: it is the one page this app caches,
 * and a cached page outlives the session that produced it. Nothing here comes
 * from the database, so there is nothing for a later user of the same device
 * to read.
 *
 * No "retry" button either — a full reload is the retry, and the browser
 * already has one. What the page owes the reader is the fact that their
 * clinic data is safe on the server, not a control that may do nothing.
 */
export default function OfflinePage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-6 py-12">
      <div className="w-full max-w-md text-center">
        <div className="mb-8 flex justify-center">
          <Image src="/brand/mrdocly-logo.svg" alt="MrDocly" width={150} height={40} priority />
        </div>

        <div
          className="rounded-[1.75rem] bg-surface px-7 py-10"
          style={{ boxShadow: "var(--edge-light), 0 30px 60px -28px rgb(19 26 54 / 0.34)" }}
        >
          <span
            className="mx-auto grid size-14 place-items-center rounded-full"
            style={{ backgroundColor: "var(--warning-soft)", color: "var(--warning)" }}
          >
            <WifiOff className="size-7" aria-hidden strokeWidth={2} />
          </span>

          <h1 className="mt-4 text-[1.375rem] font-bold tracking-tight text-ink">You&apos;re offline</h1>

          <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
            MrDocly needs a connection to show your queue, and everything in it is live — a copy kept on this
            device could be wrong by the time you read it.
          </p>
          <p className="mt-3 text-[13.5px] leading-relaxed text-ink-muted">
            Your appointments, notes, and payments are safe on the server. Reconnect and reload to pick up
            exactly where you left off.
          </p>
        </div>
      </div>
    </main>
  );
}
