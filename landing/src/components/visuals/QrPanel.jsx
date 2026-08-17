import { QRCodeSVG } from "qrcode.react";
import { hero } from "@/data/content.js";
import { whatsappLink } from "@/lib/config.js";

/** A green circle + the WhatsApp glyph, baked as a data URI so the QR
 * library can excavate clean space behind it — a badge drawn as a plain
 * DOM overlay instead would sit on top of QR modules the scanner still
 * needs to read, and this way it can't. */
const WHATSAPP_BADGE =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MCA0MCI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMjAiIGZpbGw9IiMxMjlGNDciLz48cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjAuMDcgOC4yYy02LjQ0IDAtMTEuNjcgNS4xOS0xMS42NyAxMS42IDAgMi4wNC41NCA0LjAzIDEuNTUgNS43OEw4LjIgMzEuOGw2LjM2LTEuNjZhMTEuNyAxMS43IDAgMCAwIDUuNSAxLjRoLjAxYzYuNDQgMCAxMS42Ny01LjE5IDExLjY3LTExLjYgMC0zLjEtMS4yMi02LjAxLTMuNDItOC4yYTExLjY1IDExLjY1IDAgMCAwLTguMjUtMy41NFptMCAyMS4yNGgtLjAxYTkuNyA5LjcgMCAwIDEtNC45NC0xLjM1bC0uMzYtLjIxLTMuNjguOTYuOTgtMy41OC0uMjMtLjM3YTkuNjMgOS42MyAwIDAgMS0xLjQ5LTUuMTVjMC01LjM0IDQuMzctOS42OCA5Ljc0LTkuNjggMi42IDAgNS4wNCAxLjAxIDYuODggMi44NGE5LjYzIDkuNjMgMCAwIDEgMi44NSA2Ljg1YzAgNS4zNC00LjM3IDkuNjktOS43NCA5LjY5Wm01LjM0LTcuMjVjLS4yOS0uMTUtMS43My0uODUtMi0uOTUtLjI3LS4xLS40Ni0uMTUtLjY2LjE1LS4xOS4yOS0uNzUuOTQtLjkyIDEuMTQtLjE3LjE5LS4zNC4yMi0uNjMuMDctLjI5LS4xNS0xLjI0LS40Ni0yLjM2LTEuNDYtLjg3LS43OC0xLjQ2LTEuNzQtMS42My0yLjAzLS4xNy0uMjktLjAyLS40NS4xMy0uNi4xMy0uMTMuMjktLjM0LjQ0LS41MS4xNS0uMTcuMTktLjI5LjI5LS40OC4xLS4yLjA1LS4zNy0uMDItLjUxLS4wNy0uMTUtLjY2LTEuNTgtLjkxLTIuMTctLjI0LS41Ny0uNDgtLjQ5LS42Ni0uNWgtLjU2Yy0uMTkgMC0uNS4wNy0uNzcuMzYtLjI2LjI5LTEgLjk4LTEgMi40czEuMDIgMi43OCAxLjE3IDIuOTdjLjE0LjE5IDIuMDMgMy4xIDQuOTIgNC4zNS42OS4zIDEuMjIuNDcgMS42NC42LjY5LjIyIDEuMzIuMTkgMS44Mi4xMS41NS0uMDggMS43My0uNzEgMS45Ny0xLjM5LjI0LS42OC4yNC0xLjI3LjE3LTEuMzktLjA3LS4xMy0uMjYtLjItLjU1LS4zNFoiLz48L3N2Zz4=";

/**
 * QrPanel.
 *
 * The hero's second entry path, beside the animated phone rather than
 * replacing it: someone already holding their phone taps the button, but a
 * visitor on a laptop with their phone in a pocket scans instead. The code
 * encodes the same `wa.me` deep link the primary CTA uses — a real, working
 * link, not a placeholder graphic — so it is an actual second way in.
 */
export function QrPanel() {
  return (
    // Hidden on phones: a QR code is for a visitor reading on one device with
    // their phone in a pocket. On the phone itself there is nothing to scan it
    // with, and the WhatsApp button right above it already opens the same
    // deep link — so on mobile this is a dead 13rem block above the fold.
    <div className="hidden w-full max-w-[13.5rem] shrink-0 flex-col items-center gap-4 sm:flex">
      <div className="w-full rounded-[1.5rem] border border-border bg-surface p-5 text-center shadow-[var(--edge-light),var(--shadow-raised)]">
        <p className="whitespace-pre-line text-[15px] font-bold leading-snug text-ink">
          {hero.qr.heading}
        </p>

        <div className="mt-4 rounded-lg bg-white p-1">
          <QRCodeSVG
            value={whatsappLink("Hi MrDocly, I'd like to book an appointment.")}
            size={148}
            level="Q"
            fgColor="#0d1220"
            bgColor="#ffffff"
            className="h-auto w-full"
            imageSettings={{ src: WHATSAPP_BADGE, height: 34, width: 34, excavate: true }}
          />
        </div>
      </div>

      {/* A hand-drawn arrow curving from the code down to its caption — the
          design's one bit of illustration, and the thing that turns two
          stacked blocks into an instruction. */}
      <div className="flex items-start gap-2 pl-1">
        <svg
          viewBox="0 0 40 44"
          fill="none"
          aria-hidden
          className="mt-1 h-9 w-8 shrink-0 text-brand"
        >
          <path
            d="M8 2C2 10 1 22 8 31c6 8 16 10 26 9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M27 34.5 34.5 40 29 32"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <p className="whitespace-pre-line pt-3 text-left text-[13px] leading-snug text-ink-soft">
          {hero.qr.caption}
        </p>
      </div>
    </div>
  );
}
