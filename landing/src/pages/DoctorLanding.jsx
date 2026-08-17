import { useEffect } from "react";
import { Header } from "@/components/layout/Header.jsx";
import {
  DoctorClosing,
  DoctorDashboardSection,
  DoctorFooter,
  DoctorHero,
  DoctorHowItWorks,
  DoctorTrustStrip,
} from "@/components/doctor/DoctorSections.jsx";

const TITLE = "MrDocly for doctors — run your practice, we'll handle the bookings";
const DESCRIPTION =
  "MrDocly is a WhatsApp assistant for clinics: patients book, MrDocly confirms and reminds, and you see every appointment, patient and payment in one dashboard. Free to start, set up in two minutes.";

/**
 * The doctor acquisition page at /doctor.
 *
 * Section order, copy and layout are transcribed from the approved design
 * reference in the doctor asset pack: hero → trust strip → the portal, shown
 * → how it works, in five steps → doctors vouching for it → the ask → footer.
 *
 * The nav is the patient page's `Header`, shared verbatim: one product, one
 * bar, so a visitor crossing between "/" and "/doctor" is never handed a
 * second site. It is rendered outside the `.doctor-page` wrapper rather than
 * inside it — that wrapper redefines the palette (`--mr-*`), the focus-ring
 * colour and `overflow-x`, none of which the header should inherit. It keeps
 * its default `.container-page` measure, which `.doc-container` below
 * matches value for value, so the header's edges line up with the content
 * under it. The footer below stays the doctor page's own.
 */
export default function DoctorLanding() {
  // Set per-route rather than in index.html, which belongs to the patient
  // page. No helmet dependency for two tags.
  useEffect(() => {
    const previousTitle = document.title;
    document.title = TITLE;

    const meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute("content");
    meta?.setAttribute("content", DESCRIPTION);

    return () => {
      document.title = previousTitle;
      if (previousDescription != null) meta?.setAttribute("content", previousDescription);
    };
  }, []);

  return (
    <>
      <a
        href="#doctor-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-[var(--brand)] focus:px-4 focus:py-2 focus:text-on-brand"
      >
        Skip to content
      </a>

      <Header />

      <div className="doctor-page min-h-screen pt-16 lg:pt-[4.5rem]">
        <main id="doctor-main">
          <DoctorHero />
          <DoctorTrustStrip />
          <DoctorDashboardSection />
          <DoctorHowItWorks />
          <DoctorClosing />
        </main>

        <DoctorFooter />
      </div>
    </>
  );
}
