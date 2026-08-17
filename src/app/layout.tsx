import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { ServiceWorkerRegistrar } from "@/components/ServiceWorkerRegistrar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MrDocly",
  description: "MrDocly doctor panel and admin console.",
  robots: { index: false, follow: false }, // an authenticated app has nothing for a search engine to index
  // Next emits the manifest link from app/manifest.ts automatically; these are
  // the iOS-only bits it doesn't cover. Safari ignores the manifest's
  // `display` and icons, so without them an "Add to Home Screen" install opens
  // in a Safari chrome with a screenshot as its icon.
  appleWebApp: {
    capable: true,
    title: "MrDocly",
    statusBarStyle: "default",
  },
  icons: {
    apple: [{ url: "/icons/apple-icon-180.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    // Next 16 emits only the modern `mobile-web-app-capable` for
    // `appleWebApp.capable`. Safari honours that from 17.4; before it, the
    // apple-prefixed tag is the only way a home-screen install opens without
    // browser chrome — and iPhones sit on old iOS for years.
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  // Paints the Android status bar and the iOS title area in brand teal once
  // installed, so the app doesn't open with a white strip above it.
  themeColor: "#0f766e",
  // `viewport-fit=cover` lets the layout reach under a notch; the standalone
  // shell has no browser chrome to absorb it.
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="antialiased">
        {children}
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
