"use client";

import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Download, Copy, Check, MessageCircle, AlertTriangle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

/**
 * The doctor's own booking QR, for a reception desk, a card, or a poster.
 *
 * Scanning opens WhatsApp with the booking message already typed, naming this
 * doctor. There is one platform WhatsApp number, so the doctor travels in the
 * message rather than in the number dialled (see src/lib/whatsapp-link.ts).
 *
 * `link` is built on the server and passed in, so this component never has to
 * know the platform's number or how it's stored.
 */
export function BookingQrCard({
  link,
  doctorName,
}: {
  /** Null when an admin hasn't configured the platform's booking number yet. */
  link: string | null;
  doctorName: string;
}) {
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const onCopy = () => {
    if (!link) return;
    navigator.clipboard.writeText(link).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  /**
   * Rasterizes the rendered SVG to a PNG. PNG rather than the SVG itself
   * because this gets sent to a print shop or pasted into WhatsApp, and both
   * handle SVG unevenly; 1024px so it stays sharp enlarged onto a poster.
   */
  const onDownload = () => {
    const svg = wrapRef.current?.querySelector("svg");
    if (!svg) return;

    const size = 1024;
    const source = new XMLSerializer().serializeToString(svg);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) return;
      // The SVG's own background is transparent; a QR on transparency prints
      // as black-on-black wherever the paper isn't white.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, size, size);
      context.drawImage(image, 0, 0, size, size);

      const anchor = document.createElement("a");
      anchor.href = canvas.toDataURL("image/png");
      anchor.download = `mrdocly-booking-${doctorName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;
      anchor.click();
    };
    image.src = `data:image/svg+xml;base64,${window.btoa(unescape(encodeURIComponent(source)))}`;
  };

  return (
    <Card>
      <div className="border-b border-border px-5 py-4">
        <h2 className="text-[15px] font-semibold text-ink">WhatsApp booking QR</h2>
        <p className="mt-0.5 text-[13px] text-ink-muted">
          Print this for your reception desk. Scanning it opens WhatsApp with the booking message
          already written, naming you.
        </p>
      </div>

      <CardContent>
        {link ? (
          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            {/* Stacked below `sm`. Side by side, the text column was squeezed
                to under 100px while the action buttons inside it can't shrink
                past their labels, so "Download PNG" punched out through the
                card and gave the whole page a horizontal scrollbar. */}
            <div ref={wrapRef} className="shrink-0 rounded-xl bg-white p-3 shadow-[var(--edge-light),var(--shadow-soft)]">
              <QRCodeSVG
                value={link}
                size={148}
                // Q tolerates ~25% damage — a desk card picks up scuffs, and
                // the extra modules cost nothing at this size.
                level="Q"
                fgColor="#0d1220"
                bgColor="#ffffff"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[13px] text-ink-soft">
                Patients scan, WhatsApp opens, they send the message — and land in the booking flow
                with your name attached.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={onDownload}>
                  <Download className="size-3.5" aria-hidden />
                  Download PNG
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={onCopy}>
                  {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  {copied ? "Copied" : "Copy link"}
                </Button>
                <Button asChild size="sm" variant="ghost">
                  <a href={link} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-3.5" aria-hidden />
                    Test it
                  </a>
                </Button>
              </div>
            </div>
          </div>
        ) : (
          // Deliberately not a disabled-looking placeholder QR: a code that
          // scans to nothing, printed onto a poster, is worse than an absent
          // one.
          <div className="flex gap-3 rounded-2xl border border-warning/20 bg-warning-soft p-4">
            <span className="icon-plate size-9 shrink-0 text-warning">
              <AlertTriangle className="size-[18px]" aria-hidden strokeWidth={2} />
            </span>
            <div>
              <p className="text-[13.5px] font-semibold text-ink">Not available yet</p>
              <p className="mt-0.5 text-[13px] text-ink-soft">
                Your admin hasn&apos;t set the platform&apos;s WhatsApp booking number yet. Once
                they do, your QR code appears here.
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
